<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

echo "=== PostgreSQL Tables ===\n";
$tables = DB::select("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename");
echo implode(', ', array_map(fn($t) => $t->tablename, $tables)) . "\n\n";

foreach (['tasks', 'complaints', 'submissions', 'customers', 'devices', 'daily_attendances', 'odps', 'odcs', 'cable_tracks', 'bras_devices', 'qa_team_mappings', 'numbering_settings', 'sequence_counters'] as $tbl) {
    if (Schema::hasTable($tbl)) {
        echo "[$tbl]: " . implode(', ', Schema::getColumnListing($tbl)) . "\n";
    } else {
        echo "[$tbl]: MISSING TABLE!\n";
    }
}
