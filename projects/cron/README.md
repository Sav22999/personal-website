# Scheduled jobs

## cleanup.php (daily)

- **SavComponents, Fischietto and Rendicontazione Ore:** cleans up expired sessions and login attempts older than 2 hours (IP addresses are only used for rate limiting over the past 60 minutes) and strips IP/browser data left on sessions from earlier versions. It never alters the users' own data.
- **SavComponents only:** also deletes expired email links (confirm / new password) and accounts never confirmed within 7 days.
- **SavAccount:** it runs on savaccount.eu with its own settings: `cleanup.php` calls `https://www.savaccount.eu/cron/cleanup` with `savaccount_key` from `credentials.php` (the `$cron_key` of SavAccount). It deletes expired sessions, codes, links and tokens, rate-limit attempts older than 24 hours, accounts and addresses never confirmed within 48 hours and security-log events older than 90 days.
- **Games and apps moved to illerom.eu** (rooms of the games, sessions of the apps, unconfirmed newsletter subscriptions): `cleanup.php` asks `https://www.illerom.eu/cron/cleanup.php` to clean them, with the same key.

## Projects moved to illerom.eu

The games and apps moved to `www.illerom.eu` run their jobs there. These scripts are kept only so that the jobs already
scheduled on this address keep working: they forward to the script of the same name on `https://www.illerom.eu/cron/`
(`illerom.php`) and give back its answer. They can be removed once the schedules point to illerom.eu directly.

- `thinkhop-reminders.php` (hourly)
- `fucina-reminders.php` (hourly)
- `opennewsletter-schedule.php` and `opennewsletter-reminders.php` (every 30 minutes; OpenNewsletter is now SavNewsletters)

`?force=1` (or `--force` from the command line) is passed on.

## Installation

1. Upload the entire `projects/cron/` directory to the server, including `credentials.php` (excluded from git). If missing, copy `credentials-sample.php` to `credentials.php` and set a long random key (the same as on illerom.eu).
2. Schedule the cleanup job every day at 00:00 using either:
    - **URL:** `https://www.saveriomorelli.com/projects/cron/cleanup.php?key=YOUR_KEY`
    - **Command line:** `php /path/to/site/projects/cron/cleanup.php` (no key required)

## Responses

- `200` with cleanup summary, for example:
  `{"ok": true, "deleted_expired": {"savcomponents": {"sessions_anonymised": 0, "sessions": 2, "attempts": 4, "email_links": 0, "unconfirmed_accounts": 0}, "fischietto": {"sessions_anonymised": 0, "sessions": 1, "attempts": 3}, "savaccount": {…}}, "illerom": {…}}`
- `403` Invalid or missing key
- `503` Missing `credentials.php` or key is too short
- `500` Cleanup of at least one app failed (code in response, details in PHP error log), a database did not respond, or illerom.eu answered with an error (its answer is under `illerom`).
