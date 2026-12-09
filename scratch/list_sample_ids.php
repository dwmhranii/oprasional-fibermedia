<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

echo json_encode([
    'provisioning_ids' => DB::table('provisionings')->pluck('id')->all(),
    'customer_ids' => DB::table('customers')->limit(3)->pluck('id')->all(),
    'complaint_ids' => DB::table('complaints')->limit(3)->pluck('id')->all(),
    'task_ids' => DB::table('tasks')->limit(3)->pluck('id')->all(),
]) . "\n";
