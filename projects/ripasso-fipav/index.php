<?php
/**
 * Fischietto moved from /projects/ripasso-fipav/ to /projects/fischietto/.
 *
 * Every old address goes to the same place under the new name, with its parameters: bookmarks, links in emails
 * already sent (?verify=, ?reset=, …), the installed app and calls to the API (308 keeps the method of POST requests).
 * The sign-in cookie was limited to the old folder, so it is carried over to the new one: nobody has to sign in again.
 */

declare(strict_types=1);

const OLD_BASE = '/projects/ripasso-fipav';
const NEW_BASE = '/projects/fischietto/';
const AUTH_COOKIE = 'fipav_auth';

$uri = (string)($_SERVER['REQUEST_URI'] ?? '/');
$path = (string)parse_url($uri, PHP_URL_PATH);
$query = (string)parse_url($uri, PHP_URL_QUERY);
$pos = strpos($path, OLD_BASE);
$rest = $pos === false ? '' : ltrim(substr($path, $pos + strlen(OLD_BASE)), '/');
if ($rest === 'index.php') $rest = '';
// Only plain relative paths inside the project
if (preg_match('#(^|/)\.\.(/|$)|[\x00-\x20\\\\]#', $rest)) $rest = '';

$https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off')
    || strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';

$token = $_COOKIE[AUTH_COOKIE] ?? '';
if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
    $flags = ['secure' => $https, 'httponly' => true, 'samesite' => 'Lax'];
    // The server keeps checking the real expiry of the session: this only has to outlive it
    setcookie(AUTH_COOKIE, $token, ['expires' => time() + 2592000, 'path' => NEW_BASE] + $flags);
    setcookie(AUTH_COOKIE, '', ['expires' => time() - 3600, 'path' => OLD_BASE . '/'] + $flags);
}

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$code = $method === 'GET' || $method === 'HEAD' ? 301 : 308;
header('X-Robots-Tag: noindex');
// Not stored when it carries the sign-in cookie or one-time links (?verify=, ?reset=)
header('Cache-Control: ' . ($code === 301 && $query === '' && $token === '' ? 'public, max-age=86400' : 'private, no-store'));
// Absolute https address: behind the hosting's proxy a relative one could fall back to http (and lose POST bodies)
$host = (string)($_SERVER['HTTP_HOST'] ?? 'www.saveriomorelli.com');
if (!preg_match('/^[a-z0-9.-]+(:\d+)?$/i', $host)) $host = 'www.saveriomorelli.com';
$scheme = $https || !preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $host) ? 'https' : 'http';
header('Location: ' . $scheme . '://' . $host . NEW_BASE . $rest . ($query !== '' ? '?' . $query : ''), true, $code);
exit;
