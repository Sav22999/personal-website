<?php
/**
 * The way to illerom.eu for the projects that moved there.
 *
 * The apps themselves are no longer here: the root .htaccess sends every address of a moved project here (its folder,
 * its old project page, fucina.saveriomorelli.com). The updated Android apps open it as ?app=<slug>&to=<address>.
 *
 * Everything keeps its path, parameters and, in browsers, its #fragment: room invites (?code=, ?join=), email links
 * (?verify=, ?reset=), public CVs (?user=), subscriptions, certificates. The first page of a project also takes along
 * what it had saved in the browser (games, records, preferences) and removes its old service worker.
 *
 * Three answers are made here instead of a redirect:
 * - sw.js: a service worker that removes itself (a browser does not follow a redirect for it, so the old one would stay);
 * - the widget of OpenNewsletter on other sites: it loads the one of SavNewsletters;
 * - the Android apps published before the move (they open only this address, and a redirect would throw them out to
 *   the browser): a page that asks to update them from Google Play. The updated ones carry the data over by themselves.
 */

declare(strict_types=1);

const NEW_SITE = 'https://www.illerom.eu';
// project => prefix of its keys in the browser's storage
const MOVED = [
    'chess' => 'chess_', 'opennewsletter' => 'on_', 'thinkhop' => 'thinkhop.', 'foodtrack' => 'ft.', 'sudoku' => 'sudoku.',
    'mycurriculum' => 'mc_', 'forkville' => 'forkville-', 'prism-mine' => 'pm_', 'fucina' => 'fc.', 'connect-four' => 'c4_',
    'letterhop' => 'letterhop.', 'giftwise' => 'gw.', 'sea-battle' => 'sb_', 'faceguess' => 'fg_',
];
const ALIASES = ['forza-quattro' => 'connect-four'];
// project => the beginning of the names of its service worker's caches
const CACHES = [
    'chess' => ['chess-'], 'thinkhop' => ['thinkhop-'], 'foodtrack' => ['foodtrack-', 'ft-state'], 'sudoku' => ['sudoku-'],
    'mycurriculum' => ['mycurriculum-'], 'forkville' => ['forkville-'], 'prism-mine' => ['pm-'], 'fucina' => ['fucina-'],
    'connect-four' => ['c4-'], 'letterhop' => ['letterhop-'], 'giftwise' => ['giftwise-'], 'sea-battle' => ['sb-'],
];
// project => its Android app on Google Play
const PLAY = [
    'chess' => 'com.saverio.chess', 'thinkhop' => 'com.saverio.thinkhop', 'foodtrack' => 'com.saverio.foodtrack',
    'sudoku' => 'com.saverio.sudoku', 'mycurriculum' => 'com.saverio.mycurriculum', 'forkville' => 'com.saverio.forkville',
    'prism-mine' => 'com.saverio.prismmine', 'fucina' => 'com.saverio.fucina', 'connect-four' => 'com.saverio.connectfour',
    'letterhop' => 'com.saverio.letterhop', 'giftwise' => 'com.saverio.giftwise', 'sea-battle' => 'com.saverio.seabattle',
    'faceguess' => 'com.saverio.faceguess',
];

header('X-Robots-Tag: noindex');
header('Vary: User-Agent, Sec-Fetch-Dest');

function go(string $to, int $code): void
{
    header('Cache-Control: ' . ($code === 301 ? 'public, max-age=3600' : 'no-store'));
    header('Location: ' . $to, true, $code);
    exit;
}

$uri = (string)($_SERVER['REQUEST_URI'] ?? '');
$path = (string)parse_url($uri, PHP_URL_PATH);
$query = (string)parse_url($uri, PHP_URL_QUERY);
$host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
$slug = $rest = '';
$old = true; // an old address of the project (false: ?app= of an updated Android app)

if ($host === 'fucina.saveriomorelli.com') {
    $slug = 'fucina';
    $rest = ltrim($path, '/');
} elseif (preg_match('#^/projects/about/([a-z0-9-]+)(?:/.*)?$#', $path, $m)) {
    $page = ALIASES[$m[1]] ?? $m[1];
    go(NEW_SITE . (isset(MOVED[$page]) ? "/projects/$page/" : '/'), 301);
} elseif (preg_match('#^/projects/([a-z0-9-]+)(?:/(.*))?$#', $path, $m) && $m[1] !== 'illerom') {
    $slug = ALIASES[$m[1]] ?? $m[1];
    $rest = $m[2] ?? '';
} elseif (is_string($_GET['app'] ?? null)) {
    $slug = $_GET['app'];
    $query = '';
    $old = false;
}
if (!isset(MOVED[$slug])) go(NEW_SITE . '/', 302);

$base = NEW_SITE . "/$slug/";
$to = $base . $rest . ($query !== '' ? '?' . $query : '');
// ?app=…&to=…: only inside the same project
$asked = $_GET['to'] ?? '';
if ($rest === '' && $query === '' && is_string($asked) && strpos($asked, $base) === 0 && !preg_match('/[\x00-\x20\\\\]/', $asked)) $to = $asked;

$method = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method !== 'GET' && $method !== 'HEAD') go($to, 308);

$agent = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
$dest = (string)($_SERVER['HTTP_SEC_FETCH_DEST'] ?? '');
$json = fn($v) => json_encode($v, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);

// the old service worker, when the browser looks for a new version of it: one that clears its caches and goes away
if ($old && $rest === 'sw.js') {
    header('Content-Type: text/javascript; charset=utf-8');
    header('Cache-Control: no-store');
    ?>
// <?= $slug ?> is now on <?= NEW_SITE ?>/<?= $slug ?>/: this service worker removes the old one and its copies
var PREFIXES = <?= $json(CACHES[$slug] ?? [$slug . '-']) ?>;
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
    event.waitUntil(caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) {
            return PREFIXES.some(function (p) { return k.indexOf(p) === 0; });
        }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.registration.unregister(); }).then(function () {
        return self.clients.matchAll({type: 'window'});
    }).then(function (open) {
        open.forEach(function (c) { c.navigate(c.url); });
    }));
});
<?php
    exit;
}

// the subscription widget of OpenNewsletter, still on other sites with this address: the one of SavNewsletters, loaded
// from its own address (it finds its pages from there; a redirect would leave it the old one)
if ($old && $slug === 'opennewsletter' && $rest === 'widget.js') {
    header('Content-Type: text/javascript; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    header('Access-Control-Allow-Origin: *');
    echo "(function () {\n    var s = document.createElement('script');\n    s.src = " . $json(NEW_SITE . '/savnewsletters/widget.js') . ";\n    s.async = true;\n    (document.head || document.documentElement).appendChild(s);\n})();\n";
    exit;
}

// an Android app published before the move (its own mark in the user agent, without the SavAccount of the updated ones)
$oldApp = $old && isset(PLAY[$slug]) && preg_match('#[A-Za-z]App/Android\b#', $agent) && strpos($agent, 'SavAccount') === false;
if ($oldApp && ($dest === 'document' || (in_array($dest, ['', 'empty'], true) && in_array($rest, ['', 'index.php', 'index.html'], true)))) {
    $play = 'https://play.google.com/store/apps/details?id=' . PLAY[$slug];
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    ?>
<!doctype html>
<html lang="it">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>illerom.eu</title>
<style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f4f1f7; color: #2a1430; font: 1.05rem/1.55 system-ui, sans-serif; text-align: center }
    main { padding: 1.5rem; max-width: 26rem }
    a { display: block; margin: 1rem auto 0; max-width: 18rem; padding: .8rem 1.4rem; font-weight: 600; text-decoration: none }
    .play { background: #ffd94f; color: #2a1430; transform: rotate(-1.5deg) }
    .web { color: inherit; text-decoration: underline }
    @media (prefers-color-scheme: dark) { body { background: #170f1c; color: #f3ecf7 } }
</style>
<main>
    <p>Questa app ora è su illerom.eu: aggiornala da Google Play per continuare a usarla, con i tuoi dati.<br>
        <span lang="en">This app is now on illerom.eu: update it from Google Play to keep using it, with your data.</span></p>
    <a class="play" href="<?= htmlspecialchars($play) ?>">Aggiorna · <span lang="en">Update</span></a>
    <a class="web" href="<?= htmlspecialchars($to) ?>">illerom.eu/<?= htmlspecialchars($slug) ?></a>
</main>
</html>
<?php
    exit;
}
// "empty": the page asked through the old service worker
$browser = in_array($dest, ['document', 'empty', ''], true) && strpos($agent, 'Mozilla/') === 0
    && !preg_match('/bot\b|bot[\/;)]|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse/i', $agent);
$first = in_array($rest, ['', 'index.php', 'index.html'], true);
// Fucina inside the frame of its own subdomain: its sign-in would not work in there, so it opens on the whole page
$framed = in_array($dest, ['iframe', 'frame'], true) && $slug === 'fucina';

if (!$framed && (!$browser || !$first)) go($to, 301);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('Referrer-Policy: strict-origin-when-cross-origin');
?>
<!doctype html>
<html lang="it">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>illerom.eu</title>
<link rel="canonical" href="<?= htmlspecialchars($base) ?>">
<noscript><meta http-equiv="refresh" content="0;url=<?= htmlspecialchars($to) ?>"></noscript>
<style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f4f1f7; color: #2a1430; font: 1.05rem/1.55 system-ui, sans-serif; text-align: center }
    main { padding: 1.5rem; max-width: 26rem }
    a { display: inline-block; margin-top: 1rem; padding: .8rem 1.4rem; background: #ffd94f; color: #2a1430; font-weight: 600; text-decoration: none; transform: rotate(-1.5deg) }
    main.quiet { visibility: hidden }
    @media (prefers-color-scheme: dark) { body { background: #170f1c; color: #f3ecf7 } }
</style>
<main id="m"<?= $framed ? '' : ' class="quiet"' ?>>
    <p>Questo progetto ora è su illerom.eu.<br><span lang="en">This project is now on illerom.eu.</span></p>
    <a id="go" href="<?= htmlspecialchars($to) ?>" target="_top">illerom.eu/<?= htmlspecialchars($slug) ?></a>
</main>
<script>
    (function () {
        var app = <?= $json($slug) ?>, prefix = <?= $json(MOVED[$slug]) ?>, to = <?= $json($to) ?>, framed = <?= $framed ? 'true' : 'false' ?>;
        var cached = <?= $json(CACHES[$slug] ?? []) ?>;
        var show = function () { document.getElementById('m').className = ''; };
        if (location.hash && to.indexOf('#') < 0) to += location.hash;
        document.getElementById('go').href = to;

        // what the project saved in this browser, smallest first: a too long address would not open
        var data = {}, room = 700000;
        try {
            Object.keys(localStorage).filter(function (k) { return k.indexOf(prefix) === 0; })
                .map(function (k) { return [k, localStorage.getItem(k)]; })
                .sort(function (a, b) { return a[1].length - b[1].length; })
                .forEach(function (x) {
                    var n = encodeURIComponent(x[0] + x[1]).length + 20;
                    if (n < room) { data[x[0]] = x[1]; room -= n; }
                });
        } catch (e) {}
        var next = <?= $json(NEW_SITE) ?> + '/move/#' + encodeURIComponent(JSON.stringify({app: app, to: to, data: data}));

        // the old service worker and its copies are not needed any more (its notifications stop too: they start again on illerom)
        var clean = Promise.resolve();
        try {
            var scope = location.origin + (location.hostname.indexOf('fucina.') === 0 ? '/' : '/projects/' + app + '/');
            if (navigator.serviceWorker) clean = navigator.serviceWorker.getRegistrations().then(function (l) {
                return Promise.all(l.filter(function (r) { return r.scope === scope; }).map(function (r) { return r.unregister(); }));
            });
            if (window.caches) clean = clean.then(function () { return caches.keys(); }).then(function (l) {
                return Promise.all(l.filter(function (k) { return cached.some(function (p) { return k.indexOf(p) === 0; }); }).map(function (k) { return caches.delete(k); }));
            });
        } catch (e) {}
        if (framed) { document.getElementById('go').href = next; return; }
        var left = false, leave = function () { if (!left) { left = true; location.replace(next); } };
        clean.then(leave, leave);
        setTimeout(leave, 1500);
        setTimeout(show, 2500);
    })();
</script>
</html>
