<?php
/**
 * The jobs of the projects moved to www.illerom.eu run there: the scripts here only forward to them, so the jobs
 * already scheduled on this address keep working. The key is the same on both sites.
 */

/** Runs the same script on illerom.eu: [HTTP status, its answer]. */
function illerom_cron(string $script): array
{
    if (!function_exists('curl_init')) return [500, ['error' => 'curl is not available']];
    $credentials = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
    $query = ['key' => (string)($credentials['cron_key'] ?? '')];
    if (isset($_GET['force']) || in_array('--force', $GLOBALS['argv'] ?? [], true)) $query['force'] = 1;
    @set_time_limit(320);
    $ch = curl_init("https://www.illerom.eu/cron/$script?" . http_build_query($query));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 300]);
    $body = json_decode((string)curl_exec($ch), true);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    return [$code ?: 502, is_array($body) ? $body : ['error' => 'no answer from www.illerom.eu']];
}

/** A whole job that now runs on illerom.eu: checks the key (not from the command line), forwards it and answers. */
function illerom_forward(string $script): void
{
    header('Content-Type: application/json');
    header('X-Robots-Tag: noindex, nofollow');
    $finish = function (int $status, array $body): void {
        http_response_code($status);
        echo json_encode($body, JSON_PRETTY_PRINT) . "\n";
        exit($status === 200 ? 0 : 1);
    };
    if (PHP_SAPI !== 'cli') {
        $credentials = is_file(__DIR__ . '/credentials.php') ? require __DIR__ . '/credentials.php' : [];
        $secret = (string)($credentials['cron_key'] ?? '');
        if (strlen($secret) < 32) $finish(503, ['error' => 'cron_key is not configured']);
        if (!hash_equals($secret, (string)($_GET['key'] ?? ''))) $finish(403, ['error' => 'forbidden']);
    }
    [$status, $body] = illerom_cron($script);
    $finish($status, $body);
}
