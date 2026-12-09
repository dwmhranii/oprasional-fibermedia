<?php

$data = json_decode(file_get_contents(__DIR__ . '/raw_sql_scan.json'), true);
$summary = [];
foreach ($data as $item) {
    $p = $item['pattern'];
    if (!isset($summary[$p])) $summary[$p] = [];
    $summary[$p][] = $item['file'] . ':' . $item['line'] . ' -> ' . $item['content'];
}
foreach ($summary as $p => $items) {
    echo "=== PATTERN: $p (" . count($items) . ") ===\n";
    foreach ($items as $it) {
        echo "  $it\n";
    }
    echo "\n";
}
