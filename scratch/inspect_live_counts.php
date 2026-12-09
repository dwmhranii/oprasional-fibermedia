<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$stats = [
    'users' => DB::table('users')->count(),
    'teams' => DB::table('teams')->count(),
    'team_members' => DB::table('team_members')->count(),
    'customers' => DB::table('customers')->count(),
    'submissions' => DB::table('submissions')->count(),
    'provisionings' => DB::table('provisionings')->count(),
    'tasks' => DB::table('tasks')->count(),
    'complaints' => DB::table('complaints')->count(),
    'odps' => DB::table('odps')->count(),
    'odcs' => DB::table('odcs')->count(),
    'olts' => DB::table('olts')->count(),
    'bras_devices' => DB::table('bras_devices')->count(),
    'cable_tracks' => DB::table('cable_tracks')->count(),
    'daily_attendances' => DB::table('daily_attendances')->count(),
    'office_locations' => DB::table('office_locations')->count(),
    'numbering_settings' => DB::table('numbering_settings')->count(),
    'qa_team_mappings' => DB::table('qa_team_mappings')->count(),
    'dispatch_settings' => DB::table('dispatch_settings')->count(),
    'sla_settings' => DB::table('sla_settings')->count(),
    'holidays' => DB::table('holidays')->count(),
    'pause_reasons' => DB::table('pause_reasons')->count(),
    'complaint_types' => DB::table('complaint_types')->count(),
    'packages' => DB::table('packages')->count(),
    'kpi_settings' => DB::table('kpi_settings')->count(),
];
echo json_encode($stats, JSON_PRETTY_PRINT) . "\n";
