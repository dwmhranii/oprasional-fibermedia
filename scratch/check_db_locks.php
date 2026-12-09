<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$rows = Illuminate\Support\Facades\DB::select('SELECT pid, state, query, age(clock_timestamp(), query_start) as duration, wait_event_type, wait_event FROM pg_stat_activity WHERE datname = current_database();');
echo json_encode($rows, JSON_PRETTY_PRINT) . "\n";
