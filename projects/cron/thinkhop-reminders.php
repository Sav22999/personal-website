<?php
/**
 * ThinkHop reminders: the job runs on www.illerom.eu (see illerom.php); this address stays for the schedule already set.
 *
 * URL:          https://www.saveriomorelli.com/projects/cron/thinkhop-reminders.php?key=SECRET_KEY
 * Command line: php thinkhop-reminders.php (no key needed, --force passes on)
 */

declare(strict_types=1);

require __DIR__ . '/illerom.php';
illerom_forward(basename(__FILE__));
