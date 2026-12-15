<?php
/**
 * OpenNewsletter (now SavNewsletters) scheduled sending: the job runs on www.illerom.eu (see illerom.php); this address stays for the schedule already set.
 *
 * URL:          https://www.saveriomorelli.com/projects/cron/opennewsletter-schedule.php?key=SECRET_KEY
 * Command line: php opennewsletter-schedule.php (no key needed, --force passes on)
 */

declare(strict_types=1);

require __DIR__ . '/illerom.php';
illerom_forward(basename(__FILE__));
