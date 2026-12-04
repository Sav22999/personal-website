<?php
/**
 * Fischietto — "Continua con SavAccount" (https://www.savaccount.eu, an OpenID Connect provider).
 *
 * Code flow with PKCE S256; the client secret never leaves the server. The browser makes a random key, keeps it in
 * sessionStorage and sends it to start the flow: SavAccount comes back to auth.sav.callback, which records the result
 * and sends the browser to the portal with a single-use hand-off code that works only together with that key.
 *
 * The rules (the same as the other projects):
 *   - a SavAccount already linked to an account signs in (if an administrator has enabled the account);
 *   - an address nobody has starts a new account, after the privacy notice is accepted: like every registration it
 *     waits for an administrator to enable it (SavAccount confirms the address, not the person);
 *   - an address whose account is confirmed is never joined in silence: the person proves the account is theirs with its
 *     password or with a code sent to the address;
 *   - an account whose address was never confirmed may have been opened by anyone: SavAccount proves the address, so it
 *     takes the account, and the password and sessions it had are dropped.
 * An account keeps at least one way to sign in: SavAccount can be unlinked only when the account has a password.
 */

declare(strict_types=1);

const SAV_FLOW_MINUTES = 15;   // from pressing the button to finishing (new account, proof of an existing one)
const SAV_CODE_MINUTES = 15;   // the code sent to prove an existing account
const SAV_CODE_TRIES = 5;

function sav_issuer(): string
{
    return rtrim((string)(config()['savaccount_issuer'] ?? 'https://www.savaccount.eu'), '/');
}

function sav_enabled(): bool
{
    $c = config();
    return (string)($c['savaccount_client_id'] ?? '') !== '' && (string)($c['savaccount_client_secret'] ?? '') !== '' && function_exists('curl_init');
}

/** The address SavAccount comes back to: exactly the one registered for the service. */
function sav_redirect_uri(): string
{
    $set = (string)(config()['savaccount_redirect_uri'] ?? '');
    if ($set !== '') return $set;
    return account_email_links()['portal_url'] . 'api/index.php?r=auth.sav.callback';
}

function sav_b64u(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

/** Hash of the browser's key (64 hex characters). */
function sav_key(array $b): string
{
    $k = (string)($b['key'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $k)) fail('Richiesta non valida.', 422, 'validation');
    return hash('sha256', $k);
}

/** Rate limit on the attempts table: at most $max actions of this kind from this network in $minutes. */
function sav_limit(string $kind, int $max, int $minutes): void
{
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('login_attempts') . ' WHERE ip = ? AND email = ? AND created_at > (UTC_TIMESTAMP() - INTERVAL ' . $minutes . ' MINUTE)');
    $st->execute([client_ip(), '#sav-' . $kind]);
    if ((int)$st->fetchColumn() >= $max) fail('Troppi tentativi. Riprova tra qualche minuto.', 429, 'rate_limited');
}

function sav_attempt(string $kind): void
{
    db()->prepare('INSERT INTO ' . t('login_attempts') . ' (ip, email, success, created_at) VALUES (?,?,1,?)')->execute([client_ip(), '#sav-' . $kind, now_utc()]);
}

/** Starts a flow and gives the address of SavAccount. $uid: the signed-in account that links its SavAccount (mode connect). */
function sav_start(string $mode, string $keyHash, ?int $uid): string
{
    $state = sav_b64u(random_bytes(32));
    $nonce = sav_b64u(random_bytes(24));
    $verifier = sav_b64u(random_bytes(48));
    db()->prepare('DELETE FROM ' . t('sav_flows') . ' WHERE expires_at < ?')->execute([now_utc()]);
    db()->prepare('INSERT INTO ' . t('sav_flows') . ' (key_hash, state_hash, mode, user_id, nonce, verifier, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?)')
        ->execute([$keyHash, hash('sha256', $state), $mode, $uid, $nonce, $verifier, now_utc(), gmdate('Y-m-d H:i:s', time() + SAV_FLOW_MINUTES * 60)]);
    return sav_issuer() . '/authorize?' . http_build_query([
            'response_type' => 'code', 'client_id' => (string)config()['savaccount_client_id'], 'redirect_uri' => sav_redirect_uri(),
            'scope' => 'openid profile email', 'state' => $state, 'nonce' => $nonce,
            'code_challenge' => sav_b64u(hash('sha256', $verifier, true)), 'code_challenge_method' => 'S256', 'ui_locales' => 'it',
        ], '', '&', PHP_QUERY_RFC3986);
}

/** Exchanges the code for the identity (sub, verified email, name); null when SavAccount does not confirm it. */
function sav_identity(array $flow, string $code): ?array
{
    $c = config();
    $id = (string)$c['savaccount_client_id'];
    $ch = curl_init(sav_issuer() . '/oauth/token');
    curl_setopt_array($ch, [
        CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 20, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_HTTPHEADER => ['Accept: application/json', 'Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_POSTFIELDS => http_build_query(['grant_type' => 'authorization_code', 'code' => $code, 'redirect_uri' => sav_redirect_uri(),
            'code_verifier' => $flow['verifier'], 'client_id' => $id, 'client_secret' => (string)$c['savaccount_client_secret']], '', '&', PHP_QUERY_RFC3986),
    ]);
    $raw = (string)curl_exec($ch);
    $http = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $d = json_decode($raw, true);
    if ($http !== 200 || !is_array($d) || !is_string($d['id_token'] ?? null)) {
        error_log('[fischietto] SavAccount: token endpoint answered ' . $http . ' ' . (is_array($d) ? (string)($d['error'] ?? '') : curl_error($ch)));
        return null;
    }
    // The token comes straight from SavAccount over TLS, so its claims are enough (OpenID Connect Core 3.1.3.7)
    $parts = explode('.', $d['id_token']);
    $cl = count($parts) === 3 ? json_decode((string)base64_decode(strtr($parts[1], '-_', '+/')), true) : null;
    $aud = is_array($cl) ? ($cl['aud'] ?? null) : null;
    $ok = is_array($cl) && ($cl['iss'] ?? '') === sav_issuer() && ($aud === $id || $aud === [$id]) && (int)($cl['exp'] ?? 0) > time() - 60
        && is_string($cl['nonce'] ?? null) && hash_equals((string)$flow['nonce'], $cl['nonce'])
        && is_string($cl['sub'] ?? null) && $cl['sub'] !== '' && strlen($cl['sub']) <= 190
        && ($cl['email_verified'] ?? false) === true && filter_var($cl['email'] ?? '', FILTER_VALIDATE_EMAIL);
    if (!$ok) {
        error_log('[fischietto] SavAccount: the ID token is not valid');
        return null;
    }
    $email = normalize_email((string)$cl['email']);
    $name = trim((string)($cl['name'] ?? ''));
    if (mb_strlen($name) < 2) $name = trim((string)($cl['nickname'] ?? ''));
    return ['sub' => $cl['sub'], 'email' => mb_substr($email, 0, 190), 'name' => mb_substr($name, 0, 100)];
}

function sav_user_by_sub(string $sub, int $exceptId = 0): ?array
{
    $st = db()->prepare('SELECT * FROM ' . t('users') . ' WHERE sav_sub = ? AND id <> ?');
    $st->execute([$sub, $exceptId]);
    return $st->fetch() ?: null;
}

function sav_flow_row(string $where, array $args): ?array
{
    $st = db()->prepare('SELECT * FROM ' . t('sav_flows') . " WHERE $where");
    $st->execute($args);
    return $st->fetch() ?: null;
}

function sav_drop(array $f): void
{
    db()->prepare('DELETE FROM ' . t('sav_flows') . ' WHERE id = ?')->execute([$f['id']]);
}

/** SavAccount comes back here (a full page, not a fetch): it records the result and sends the browser back to the portal. */
function sav_callback(): void
{
    header('Cache-Control: no-store');
    header('Referrer-Policy: no-referrer');
    $portal = account_email_links()['portal_url'];
    $go = function (string $query) use ($portal) {
        header('Location: ' . $portal . '?' . $query, true, 302);
        exit;
    };
    $state = $_GET['state'] ?? '';
    $flow = is_string($state) && $state !== '' ? sav_flow_row('state_hash = ? AND result IS NULL AND expires_at > ?', [hash('sha256', $state), now_utc()]) : null;
    if (!$flow) $go('sav_error=expired');
    $drop = function () use ($flow, $go) {
        sav_drop($flow);
        $go('sav_error=failed');
    };
    if (!sav_enabled()) $drop();
    if (isset($_GET['iss']) && $_GET['iss'] !== sav_issuer()) $drop();
    if (isset($_GET['error'])) {
        sav_drop($flow);
        $go('sav_error=' . ($_GET['error'] === 'access_denied' ? 'cancelled' : 'failed'));
    }
    $code = $_GET['code'] ?? '';
    $who = is_string($code) && $code !== '' && strlen($code) <= 500 ? sav_identity($flow, $code) : null;
    if (!$who) $drop();

    $target = null;
    if ($flow['mode'] === 'connect') {
        $result = sav_user_by_sub($who['sub'], (int)$flow['user_id']) ? 'taken' : 'connected';
        $target = (int)$flow['user_id'];
    } elseif ($u = sav_user_by_sub($who['sub'])) {
        $result = 'in';
        $target = (int)$u['id'];
    } elseif ($u = find_user_by_email($who['email'])) {
        $target = (int)$u['id'];
        if (empty($u['email_verified_at'])) {
            // Never confirmed: whoever proves the address takes the account; its password and sessions go
            db()->prepare('UPDATE ' . t('users') . " SET sav_sub = ?, email_verified_at = ?, password_hash = '', must_change_password = 0 WHERE id = ?")
                ->execute([$who['sub'], now_utc(), $target]);
            db()->prepare('DELETE FROM ' . t('auth_tokens') . ' WHERE user_id = ?')->execute([$target]);
            db()->prepare('DELETE FROM ' . t('email_tokens') . ' WHERE user_id = ?')->execute([$target]);
            $result = 'in';
        } else {
            $result = 'link';
        }
    } else {
        $result = 'signup';
    }
    $handoff = bin2hex(random_bytes(32));
    db()->prepare('UPDATE ' . t('sav_flows') . ' SET result = ?, target_id = ?, sub = ?, email = ?, name = ?, handoff_hash = ?, expires_at = ? WHERE id = ?')
        ->execute([$result, $target, $who['sub'], $who['email'], $who['name'], hash('sha256', $handoff), gmdate('Y-m-d H:i:s', time() + SAV_FLOW_MINUTES * 60), $flow['id']]);
    $go('sav=' . $handoff);
}

/** The flow a hand-off code belongs to, only for the browser that started it. */
function sav_flow_for(array $b, array $results): array
{
    $h = (string)($b['handoff'] ?? '');
    $f = preg_match('/^[a-f0-9]{64}$/', $h) ? sav_flow_row('handoff_hash = ? AND expires_at > ?', [hash('sha256', $h), now_utc()]) : null;
    if (!$f || !hash_equals((string)$f['key_hash'], sav_key($b)) || !in_array($f['result'], $results, true)) {
        sav_attempt('finish');
        fail('Questo accesso con SavAccount è scaduto: ricomincia.', 410, 'sav_expired');
    }
    return $f;
}

/** Links a SavAccount to an account (refusing one already used by another account) and tells the account by email. */
function sav_link(int $uid, string $sub): void
{
    if (sav_user_by_sub($sub, $uid)) fail('Questo SavAccount è già collegato a un altro account Fischietto.', 409, 'sav_taken');
    $u = find_user($uid);
    db()->prepare('UPDATE ' . t('users') . ' SET sav_sub = ? WHERE id = ?')->execute([$sub, $uid]);
    if ((string)($u['sav_sub'] ?? '') !== $sub) send_sav_notice($u, true);
}

/**
 * Signs in the account of a flow, with the same checks as the sign-in with password. Accounts still waiting for an
 * administrator get the "pending" answer, which the portal shows as such.
 */
function sav_sign_in(int $uid): array
{
    $u = find_user($uid);
    if (!$u) fail('Questo accesso con SavAccount è scaduto: ricomincia.', 410, 'sav_expired');
    if ($u['status'] === 'disabled') fail('Il tuo account è stato disabilitato. Contatta l\'amministratore.', 403, 'disabled');
    if ($u['status'] === 'pending' || (int)$u['permissions'] < PERM_USER) {
        fail('Il tuo account è in attesa di abilitazione da parte di un amministratore. Potrai accedere con SavAccount appena sarà approvato.', 403, 'pending');
    }
    db()->prepare('UPDATE ' . t('users') . ' SET last_login_at = ?, last_seen_at = ? WHERE id = ?')->execute([now_utc(), now_utc(), $uid]);
    $sess = create_auth_session($uid);
    return ['user' => public_user($u), 'csrf' => $sess['csrf']];
}

/** A new account confirmed by SavAccount: like every registration it waits for an administrator. */
function sav_create_account(array $f, string $name): void
{
    db()->prepare('INSERT INTO ' . t('users') . " (name, email, password_hash, permissions, status, email_verified_at, sav_sub, created_at) VALUES (?,?,'',?, 'pending', ?, ?, ?)")
        ->execute([$name, $f['email'], PERM_NONE, now_utc(), $f['sub'], now_utc()]);
    notify_admin_new_user($name, (string)$f['email']);
}

// ---------- Emails ----------

function sav_email(array $user, string $subject, string $title, array $paragraphs, ?string $code = null): void
{
    if (!mail_enabled()) return;
    $links = account_email_links();
    $first = trim(explode(' ', trim((string)$user['name']))[0]) ?: (string)$user['name'];
    $html = '<h1 style="margin:0 0 14px;font-size:22px;color:#13203A">' . email_esc($title) . '</h1>'
        . '<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#4B5B78">Ciao ' . email_esc($first) . ',</p>';
    foreach ($paragraphs as $i => $p) {
        $html .= '<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#4B5B78">' . email_esc($p) . '</p>';
        if ($i === 0 && $code !== null) {
            $html .= '<p style="margin:6px 0 20px;text-align:center;font-size:30px;font-weight:700;letter-spacing:8px;color:#13203A">' . email_esc($code) . '</p>';
        }
    }
    $text = "Ciao $first,\n\n" . ($code !== null ? $paragraphs[0] . "\n\n$code\n\n" . implode("\n\n", array_slice($paragraphs, 1)) : implode("\n\n", $paragraphs)) . "\n";
    $r = send_mail((string)$user['email'], (string)$user['name'], $subject,
        email_layout($html, ['preheader' => $subject, 'icon_url' => $links['icon_url'], 'home_url' => $links['portal_url'], 'credit_url' => $links['credit_url']]), $text);
    if (empty($r['sent']) && empty($r['ok'])) error_log('[fischietto] SavAccount email not sent to user #' . $user['id']);
}

function send_sav_code(array $user, string $code): void
{
    sav_email($user, 'Il tuo codice per collegare SavAccount a Fischietto', 'Collega SavAccount', [
        'questo è il codice per collegare SavAccount al tuo account Fischietto:',
        'Vale ' . SAV_CODE_MINUTES . ' minuti. Se non sei stato tu, ignora questa email: senza il codice non succede niente.',
    ], $code);
}

function send_sav_notice(array $user, bool $linked): void
{
    $p = $linked
        ? ['da ora puoi accedere a Fischietto anche con SavAccount.', 'Se non sei stato tu, accedi, scollega SavAccount dal tuo profilo e cambia la password.']
        : ['non puoi più accedere a Fischietto con SavAccount: continua ad accedere con email e password.', 'Se non sei stato tu, accedi e cambia la password.'];
    sav_email($user, $linked ? 'SavAccount collegato al tuo account Fischietto' : 'SavAccount scollegato dal tuo account Fischietto',
        $linked ? 'SavAccount collegato' : 'SavAccount scollegato', $p);
}
