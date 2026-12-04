<?php
/**
 * Portal API. Every call names its action with ?r=name.
 *
 * Public:            auth.register, auth.login, auth.logout, auth.me
 * SavAccount:        auth.sav.start, auth.sav.callback (SavAccount comes back there), auth.sav.finish, auth.sav.create,
 *                    auth.sav.code, auth.sav.link, auth.sav.unlink   (see lib/savaccount.php)
 * User (>=1):        content, state.get, state.set, auth.password, auth.profile
 *   (after a password reset only auth.password is allowed until the password is changed)
 * Content moderator (>=5): admin.overview (aggregated, anonymous), admin.content, admin.question.save|toggle|delete, admin.ref.save|delete, admin.flags
 * Administrator (>=9): admin.users, admin.user.stats (read-only), admin.user.update|reset_password|delete (users and moderators only)
 *                      admin.user.send_activation, admin.user.send_activation_all ("account activated" email)
 *                      admin.documents, admin.document.save (multipart) | delete | move ("Other useful documents" only)
 * Master admin (10): same as above, also on administrators, plus admin.user.transfer_master
 */

declare(strict_types=1);

require __DIR__ . '/../lib/bootstrap.php';
require __DIR__ . '/../lib/schema.php';
require __DIR__ . '/../lib/content.php';
require __DIR__ . '/../lib/mailer.php';
require __DIR__ . '/../lib/email-template.php';
require __DIR__ . '/../lib/users.php';
require __DIR__ . '/../lib/documents.php';
require __DIR__ . '/../lib/savaccount.php';

set_exception_handler(function (Throwable $e) {
    error_log('[fipav-ripasso] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    $debug = false;
    try {
        $debug = !empty(config()['debug']);
    } catch (Throwable $ignored) {
    }
    fail('Errore interno del server.' . ($debug ? ' ' . $e->getMessage() : ''), 500, 'server_error');
});

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$route = (string)($_GET['r'] ?? '');

// Every request that changes data must be a POST with a JSON body:
// forms on other sites cannot send JSON without a CORS preflight, which is not allowed here.
if ($method === 'POST') {
    $ct = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    // Only exception: PDF uploads use multipart/form-data (protected by the CSRF token header)
    $isUpload = $route === 'admin.document.save' && strpos($ct, 'multipart/form-data') === 0;
    if (strpos($ct, 'application/json') !== 0 && !$isUpload) {
        // A file larger than post_max_size empties the request: report it clearly
        if ($route === 'admin.document.save' && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
            fail('Il PDF è troppo grande: il limite è ' . round(documents_max_bytes() / 1048576) . ' MB.', 413, 'too_large');
        }
        fail('Content-Type non supportato.', 415, 'bad_content_type');
    }
} elseif ($method !== 'GET') {
    fail('Metodo non consentito.', 405, 'method');
}

function only(string $m): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== $m) fail('Metodo non consentito.', 405, 'method');
}

switch ($route) {

    // ---------- Authentication ----------

    case 'auth.me':
        only('GET');
        $s = current_session();
        if (!$s) send_json(['ok' => true, 'user' => null, 'savaccount' => sav_enabled()]);
        send_json(['ok' => true, 'user' => public_user($s), 'csrf' => $s['csrf_token'], 'savaccount' => sav_enabled()]);

    case 'auth.register':
        only('POST');
        $u = register_user(request_body());
        send_json(['ok' => true, 'message' => mail_enabled()
            ? 'Registrazione ricevuta. Ti abbiamo inviato un link per confermare la tua email (controlla anche lo spam); poi un amministratore abiliterà il tuo account. Se con questo indirizzo hai già un account, accedi.'
            : 'Registrazione ricevuta. Potrai accedere quando un amministratore avrà abilitato il tuo account. Se con questo indirizzo hai già un account, accedi.', 'user' => $u], 201);

    case 'auth.verify':
        only('POST');
        $u = verify_email_token((string)(request_body()['token'] ?? ''));
        // Like a magic link it signs in, but only an account already enabled by an administrator
        if (!user_can_use($u)) send_json(['ok' => true, 'message' => 'Email confermata. Potrai accedere quando un amministratore avrà abilitato il tuo account.']);
        db()->prepare('UPDATE ' . t('users') . ' SET last_login_at = ?, last_seen_at = ? WHERE id = ?')->execute([now_utc(), now_utc(), $u['id']]);
        $sess = create_auth_session((int)$u['id']);
        send_json(['ok' => true, 'user' => public_user($u), 'csrf' => $sess['csrf']]);

    case 'auth.login':
        only('POST');
        send_json(['ok' => true] + login_user(request_body()));

    case 'auth.logout':
        only('POST');
        $s = current_session();
        if ($s) require_csrf($s);
        destroy_auth_session();
        send_json(['ok' => true]);

    case 'auth.password':
        only('POST');
        $s = require_user(PERM_USER, true);
        require_csrf($s);
        $u = change_own_password($s, request_body());
        send_json(['ok' => true, 'user' => public_user($u)]);

    case 'auth.profile':
        only('POST');
        $s = require_user();
        require_csrf($s);
        $name = str_param(request_body(), 'name', 100, true);
        if (mb_strlen($name) < 2) fail('Nome troppo corto.', 422, 'validation');
        db()->prepare('UPDATE ' . t('users') . ' SET name = ? WHERE id = ?')->execute([$name, $s['id']]);
        send_json(['ok' => true, 'user' => public_user(find_user($s['id']))]);

    // ---------- Continua con SavAccount (lib/savaccount.php) ----------

    case 'auth.sav.callback':
        // A page SavAccount opens (it redirects back to the portal), not a JSON call
        only('GET');
        ensure_schema();
        sav_callback();

    case 'auth.sav.start':
        // {mode: login|connect, key} -> {url}: the page goes there; connect links the signed-in account
        only('POST');
        if (!sav_enabled()) fail('L’accesso con SavAccount non è disponibile in questo momento.', 503, 'sav_off');
        ensure_schema();
        $b = request_body();
        $keyHash = sav_key($b);
        $uid = null;
        $mode = ($b['mode'] ?? '') === 'connect' ? 'connect' : 'login';
        if ($mode === 'connect') {
            $s = require_user();
            require_csrf($s);
            $uid = (int)$s['id'];
        }
        sav_limit('start', 30, 15);
        sav_attempt('start');
        send_json(['ok' => true, 'url' => sav_start($mode, $keyHash, $uid)]);

    case 'auth.sav.finish':
        // {handoff, key}: what SavAccount said. Signed in, linked, or what is left to do (a new account, or proving an existing one)
        only('POST');
        ensure_schema();
        sav_limit('finish', 30, 15);
        $b = request_body();
        $f = sav_flow_for($b, ['in', 'connected', 'taken', 'signup', 'link']);
        if ($f['result'] === 'taken') {
            sav_drop($f);
            fail('Questo SavAccount è già collegato a un altro account Fischietto.', 409, 'sav_taken');
        }
        if ($f['result'] === 'in') {
            sav_drop($f);
            send_json(['ok' => true] + sav_sign_in((int)$f['target_id']));
        }
        if ($f['result'] === 'connected') {
            $s = current_session();
            if (!$s || (int)$s['id'] !== (int)$f['target_id']) fail('Questo accesso con SavAccount è scaduto: ricomincia.', 410, 'sav_expired');
            sav_drop($f);
            sav_link((int)$s['id'], (string)$f['sub']);
            send_json(['ok' => true, 'connected' => true, 'user' => public_user(find_user((int)$s['id']))]);
        }
        if ($f['result'] === 'signup') send_json(['ok' => true, 'signup' => ['name' => $f['name'], 'email' => $f['email']]]);
        $u = find_user((int)$f['target_id']);
        send_json(['ok' => true, 'link' => ['email' => $f['email'], 'hasPassword' => $u && (string)$u['password_hash'] !== '']]);

    case 'auth.sav.create':
        // {handoff, key, name, acceptPrivacy}: a new account for an address nobody has, confirmed by SavAccount
        only('POST');
        ensure_schema();
        $b = request_body();
        $f = sav_flow_for($b, ['signup']);
        $name = str_param($b, 'name', 100, true);
        if (mb_strlen($name) < 2) fail('Inserisci nome e cognome.', 422, 'validation');
        if (empty($b['acceptPrivacy'])) fail('Per creare l’account devi aver letto l’informativa sulla privacy.', 422, 'privacy_required');
        // Someone may have taken the address or this SavAccount in the meantime
        if (find_user_by_email((string)$f['email']) || sav_user_by_sub((string)$f['sub'])) {
            sav_drop($f);
            fail('Questo accesso con SavAccount è scaduto: ricomincia.', 410, 'sav_expired');
        }
        sav_create_account($f, $name);
        sav_drop($f);
        send_json(['ok' => true, 'pending' => true, 'message' => 'Account creato. Un amministratore deve abilitarlo: appena sarà approvato potrai accedere con SavAccount.'], 201);

    case 'auth.sav.code':
        // {handoff, key}: sends a code to the address of the existing account, to prove it is theirs
        only('POST');
        ensure_schema();
        $b = request_body();
        $f = sav_flow_for($b, ['link']);
        if (!mail_enabled()) fail('L’invio delle email non è disponibile: usa la password del tuo account.', 503, 'mail_off');
        sav_limit('code', 3, 15);
        sav_attempt('code');
        $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        db()->prepare('UPDATE ' . t('sav_flows') . ' SET code_hash = ?, code_tries = 0, code_until = ? WHERE id = ?')
            ->execute([hash('sha256', $f['id'] . ':' . $code), gmdate('Y-m-d H:i:s', time() + SAV_CODE_MINUTES * 60), $f['id']]);
        send_sav_code(find_user((int)$f['target_id']), $code);
        send_json(['ok' => true]);

    case 'auth.sav.link':
        // {handoff, key, password | code}: proves the existing account, joins the SavAccount to it and signs in
        only('POST');
        ensure_schema();
        $b = request_body();
        $f = sav_flow_for($b, ['link']);
        sav_limit('link', 10, 15);
        $u = find_user((int)$f['target_id']);
        if (!$u) {
            sav_drop($f);
            fail('Questo accesso con SavAccount è scaduto: ricomincia.', 410, 'sav_expired');
        }
        if (isset($b['code'])) {
            // Counted before it is compared; after 5 wrong codes a new one has to be asked for
            if (!$f['code_hash'] || (int)$f['code_tries'] >= SAV_CODE_TRIES || strtotime($f['code_until'] . ' UTC') < time()) {
                fail('Il codice è scaduto: chiedine uno nuovo.', 410, 'sav_code_expired');
            }
            db()->prepare('UPDATE ' . t('sav_flows') . ' SET code_tries = code_tries + 1 WHERE id = ?')->execute([$f['id']]);
            if (!hash_equals((string)$f['code_hash'], hash('sha256', $f['id'] . ':' . str_param($b, 'code', 12)))) fail('Il codice non è corretto.', 422, 'sav_code_wrong');
        } else {
            $ok = (string)$u['password_hash'] !== '' && password_verify((string)($b['password'] ?? ''), $u['password_hash']);
            if (!$ok) {
                sav_attempt('link');
                fail('La password non è corretta.', 422, 'bad_password');
            }
        }
        sav_drop($f);
        sav_link((int)$u['id'], (string)$f['sub']);
        send_json(['ok' => true] + sav_sign_in((int)$u['id']));

    case 'auth.sav.unlink':
        // Only when the account has a password: it always keeps a way to sign in
        only('POST');
        $s = require_user();
        require_csrf($s);
        $row = find_user((int)$s['id']);
        if (empty($row['sav_sub'])) send_json(['ok' => true, 'user' => public_user($row)]);
        if ((string)$row['password_hash'] === '') fail('Prima scegli una password: il tuo account deve avere almeno un modo per accedere.', 409, 'sav_last_method');
        db()->prepare('UPDATE ' . t('users') . ' SET sav_sub = NULL WHERE id = ?')->execute([$s['id']]);
        send_sav_notice($row, false);
        send_json(['ok' => true, 'user' => public_user(find_user((int)$s['id']))]);

    // ---------- Quiz content ----------

    case 'content':
        only('GET');
        require_user();
        $version = meta_get('content_version', '0');
        $etag = '"c' . $version . '"';
        header('ETag: ' . $etag);
        if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $etag) {
            header('Cache-Control: private, no-cache');
            http_response_code(304);
            exit;
        }
        if (!headers_sent() && extension_loaded('zlib') && !ini_get('zlib.output_compression')) {
            ob_start('ob_gzhandler');
        }
        $data = fetch_content(false);
        $data['documents'] = list_documents(false);
        http_response_code(200);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: private, no-cache');
        header('X-Content-Type-Options: nosniff');
        echo json_encode(['ok' => true] + $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;

    // ---------- Personal state (statistics, bookmarks, suspended quizzes) ----------

    case 'state.get':
        only('GET');
        $s = require_user();
        $st = db()->prepare('SELECT state_key, value, updated_at FROM ' . t('user_state') . ' WHERE user_id = ?');
        $st->execute([$s['id']]);
        $out = [];
        foreach ($st as $r) $out[$r['state_key']] = $r['value'];
        send_json(['ok' => true, 'state' => $out]);

    case 'state.set':
        only('POST');
        $s = require_user();
        require_csrf($s);
        $body = request_body();
        $items = $body['items'] ?? null;
        if (!is_array($items) || !$items) fail('Nessun dato da salvare.', 422, 'validation');
        $up = db()->prepare('INSERT INTO ' . t('user_state') . ' (user_id, state_key, value, updated_at) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = VALUES(updated_at)');
        $del = db()->prepare('DELETE FROM ' . t('user_state') . ' WHERE user_id = ? AND state_key = ?');
        foreach ($items as $key => $value) {
            if (!in_array($key, STATE_KEYS, true)) fail('Chiave non valida: ' . $key, 422, 'validation');
            if ($value === null) {
                $del->execute([$s['id'], $key]);
                continue;
            }
            if (!is_string($value)) fail('Valore non valido.', 422, 'validation');
            if (strlen($value) > 4 * 1024 * 1024) fail('Dati troppo grandi.', 413, 'too_large');
            json_decode($value);
            if (json_last_error() !== JSON_ERROR_NONE) fail('Valore non valido (JSON atteso).', 422, 'validation');
            $up->execute([$s['id'], $key, $value, now_utc()]);
        }
        send_json(['ok' => true]);

    // ---------- Content editing (permissions >= 5) ----------

    case 'admin.content':
        only('GET');
        require_user(PERM_EDITOR);
        send_json(['ok' => true, 'sources' => SOURCES] + fetch_content(true));

    case 'admin.question.save':
        only('POST');
        $s = require_user(PERM_EDITOR);
        require_csrf($s);
        $code = save_question(request_body(), $s['id']);
        send_json(['ok' => true, 'code' => $code]);

    case 'admin.question.toggle':
        only('POST');
        $s = require_user(PERM_EDITOR);
        require_csrf($s);
        $b = request_body();
        set_question_active(str_param($b, 'code', 32, true), !empty($b['active']), $s['id']);
        send_json(['ok' => true]);

    case 'admin.question.delete':
        only('POST');
        $s = require_user(PERM_EDITOR);
        require_csrf($s);
        delete_question(str_param(request_body(), 'code', 32, true));
        send_json(['ok' => true]);

    case 'admin.ref.save':
        only('POST');
        $s = require_user(PERM_EDITOR);
        require_csrf($s);
        $ref = save_ref(request_body(), $s['id']);
        send_json(['ok' => true, 'code' => $ref['code']]);

    case 'admin.ref.delete':
        only('POST');
        $s = require_user(PERM_EDITOR);
        require_csrf($s);
        delete_ref(str_param(request_body(), 'code', 32, true));
        send_json(['ok' => true]);

    case 'admin.flags':
        only('GET');
        require_user(PERM_EDITOR);
        send_json(['ok' => true, 'flags' => admin_list_flags()]);

    case 'admin.flag.close':
        // Simulation reports only: quiz reports are closed by the users themselves
        only('POST');
        $s = require_user(PERM_EDITOR);
        require_csrf($s);
        $b = request_body();
        admin_close_sim_flag(str_param($b, 'id', 16, true), !empty($b['closed']));
        send_json(['ok' => true]);

    // ---------- User management (permissions >= 9; administrators only by the master admin) ----------

    case 'admin.users':
        only('GET');
        $s = require_user(PERM_ADMIN);
        send_json(['ok' => true, 'users' => admin_list_users($s), 'levels' => PERMISSION_LEVELS, 'assignable' => ASSIGNABLE_LEVELS, 'mailEnabled' => mail_enabled()]);

    case 'admin.overview':
        only('GET');
        require_user(PERM_EDITOR);
        send_json(['ok' => true, 'overview' => admin_overview()]);

    case 'admin.user.stats':
        only('GET');
        require_user(PERM_ADMIN);
        send_json(['ok' => true, 'stats' => admin_user_stats((int)($_GET['id'] ?? 0))]);

    case 'admin.user.update':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        $u = admin_update_user($s, request_body());
        // "mail" is present only when an email was attempted (account enabled for the first time, or role changed)
        send_json(['ok' => true, 'user' => public_user($u), 'mail' => $GLOBALS['last_account_mail'] ?? null, 'mailEnabled' => mail_enabled()]);

    case 'admin.user.send_activation':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        admin_send_activation($s, (int)(request_body()['id'] ?? 0));
        send_json(['ok' => true]);

    case 'admin.user.send_activation_all':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        send_json(['ok' => true] + admin_send_activation_all($s));

    case 'admin.user.reset_password':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        $id = (int)(request_body()['id'] ?? 0);
        $pw = admin_reset_password($s, $id);
        // The temporary password is also emailed to the user (it only works until they choose a new one)
        $mail = mail_enabled() ? send_account_emails([find_user($id)], 'password_reset', ['temp_password' => $pw])[0] : null;
        send_json(['ok' => true, 'password' => $pw, 'mail' => $mail]);

    case 'admin.user.delete':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        admin_delete_user($s, (int)(request_body()['id'] ?? 0));
        send_json(['ok' => true, 'mail' => $GLOBALS['last_account_mail'] ?? null]);

    // ---------- Other useful documents (permissions >= 9) ----------

    case 'admin.documents':
        only('GET');
        require_user(PERM_ADMIN);
        send_json(['ok' => true, 'documents' => list_documents(true), 'maxBytes' => documents_max_bytes()]);

    case 'admin.document.save':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        if (empty($_POST) && empty($_FILES) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
            fail('Il PDF è troppo grande: il limite è ' . round(documents_max_bytes() / 1048576) . ' MB.', 413, 'too_large');
        }
        $doc = save_document($_POST, $_FILES['file'] ?? null, $s['id']);
        send_json(['ok' => true, 'document' => $doc]);

    case 'admin.document.delete':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        delete_document((int)(request_body()['id'] ?? 0));
        send_json(['ok' => true]);

    case 'admin.document.move':
        only('POST');
        $s = require_user(PERM_ADMIN);
        require_csrf($s);
        $b = request_body();
        move_document((int)($b['id'] ?? 0), (int)($b['dir'] ?? 0));
        send_json(['ok' => true]);

    case 'admin.user.transfer_master':
        only('POST');
        $s = require_user(PERM_MASTER);
        require_csrf($s);
        $u = admin_transfer_master($s, request_body());
        send_json(['ok' => true, 'user' => public_user($u), 'mail' => $GLOBALS['last_account_mail'] ?? null]);

    default:
        fail('Azione sconosciuta.', 404, 'not_found');
}
