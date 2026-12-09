<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$kpiService = app(\App\Modules\Kpi\Services\KpiService::class);
$salesUser = \App\Models\User::role('Sales')->first() ?? \App\Models\User::first();
echo "Testing computeSalesKpi with user {$salesUser->name} (ID: {$salesUser->id})...\n";

try {
    $res = $kpiService->computeSalesKpi(now()->format('Y-m'), $salesUser->id);
    echo "SUCCESS! Score: " . ($res['score'] ?? 'N/A') . "\n";
} catch (\Throwable $e) {
    echo "FAILED: " . $e->getMessage() . "\n";
}
