<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

// Inspect SQLite migrate:fresh customer indexes
config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:']);
DB::purge('sqlite');
Artisan::call('migrate:fresh', ['--database' => 'sqlite']);
$indexes = DB::connection('sqlite')->select("SELECT name, sql FROM sqlite_master WHERE type='index' AND tbl_name='customers'");
echo json_encode($indexes, JSON_PRETTY_PRINT) . "\n";
