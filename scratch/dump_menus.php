<?php

require __DIR__ . '/../vendor/autoload.php';

$files = glob(__DIR__ . '/../app/Modules/*/menu.php');
foreach ($files as $file) {
    $items = require $file;
    $module = basename(dirname($file));
    echo "=== Module: $module ===\n";
    foreach ($items as $item) {
        $p = $item['permission'] ?? 'NONE';
        echo "Menu: {$item['title']} | perm: {$p} | route: {$item['route']}\n";
        if (!empty($item['tabs'])) {
            foreach ($item['tabs'] as $t) {
                $tp = $t['permission'] ?? 'NONE';
                echo "   Tab: {$t['title']} | perm: {$tp} | route: {$t['route']}\n";
            }
        }
    }
    echo "\n";
}

