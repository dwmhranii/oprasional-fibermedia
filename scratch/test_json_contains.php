<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

echo "Testing whereJsonContains in PostgreSQL:\n";

try {
    $c = \App\Models\Team::whereJsonContains('coverage_areas', 'Kepanjen')->count();
    echo "Team::whereJsonContains('coverage_areas', 'Kepanjen'): SUCCESS (count: $c)\n";
} catch (\Throwable $e) {
    echo "Team::whereJsonContains FAILED: " . $e->getMessage() . "\n";
}

try {
    $c = \App\Models\OfficeLocation::whereJsonContains('valid_wifi_ips', '127.0.0.1')->count();
    echo "OfficeLocation::whereJsonContains('valid_wifi_ips', '127.0.0.1'): SUCCESS (count: $c)\n";
} catch (\Throwable $e) {
    echo "OfficeLocation::whereJsonContains FAILED: " . $e->getMessage() . "\n";
}
