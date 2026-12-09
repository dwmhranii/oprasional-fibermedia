<?php
foreach (['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'] as $file) {
    $size = getimagesize(__DIR__ . '/../public/' . $file);
    echo "$file: Width={$size[0]}, Height={$size[1]}, MIME={$size['mime']}\n";
}
