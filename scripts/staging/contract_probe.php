<?php
declare(strict_types=1);

/**
 * Isolated contract probe for the public schedule.
 *
 * Runs the real query path (tbt_public_sessions_state) against the throw-away
 * contract database and prints the result as JSON. Optional first argument:
 * a file to require instead of lib/public_pages.php (used for mutant runs).
 */

$libFile = $argv[1] ?? (__DIR__ . '/../../lib/public_pages.php');
$nowArg = $argv[2] ?? '2027-01-01T00:00:00+00:00';

require_once __DIR__ . '/../../config.php';
require_once __DIR__ . '/../../lib/supabase.php';
require_once $libFile;

$now = new DateTimeImmutable($nowArg);
$state = tbt_public_sessions_state(8, $now);

$items = [];
foreach ($state['items'] ?? [] as $row) {
    $items[] = [
        'title' => $row['title'] ?? null,
        'starts' => isset($row['starts']) ? $row['starts']->format('c') : null,
        'ends' => isset($row['ends']) ? $row['ends']->format('c') : null,
        'place' => $row['place'] ?? null,
    ];
}

echo json_encode(['status' => $state['status'] ?? 'unknown', 'items' => $items], JSON_UNESCAPED_UNICODE), "\n";
