<?php
/**
 * OpenNewsletter (now SavNewsletters) reminders: the job runs on www.illerom.eu (see illerom.php); this address stays for the schedule already set.
 *
 * URL:          https://www.saveriomorelli.com/projects/cron/opennewsletter-reminders.php?key=SECRET_KEY
 * Command line: php opennewsletter-reminders.php (no key needed, --force passes on)
 */

declare(strict_types=1);

require __DIR__ . '/illerom.php';
illerom_forward(basename(__FILE__));
