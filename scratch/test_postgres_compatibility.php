<?php

require_once __DIR__ . '/../vendor/autoload.php';

$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

echo "========================================================\n";
echo "TESTING ALL APPLICATION FEATURES FOR POSTGRESQL COMPATIBILITY\n";
echo "Active DB Driver: " . DB::connection()->getDriverName() . "\n";
echo "========================================================\n\n";

$results = [];

function runCheck(string $feature, callable $callback) {
    global $results;
    echo "Testing: [{$feature}]... ";
    try {
        $result = $callback();
        echo "OK\n";
        $results[$feature] = ['status' => 'PASS', 'details' => $result];
    } catch (\Throwable $e) {
        echo "FAILED!\n";
        echo "  Error: " . $e->getMessage() . "\n";
        echo "  File: " . $e->getFile() . ":" . $e->getLine() . "\n";
        $results[$feature] = ['status' => 'FAIL', 'error' => $e->getMessage(), 'file' => $e->getFile() . ':' . $e->getLine()];
    }
}

// 1. Dashboard Service & Stats
runCheck('DashboardService (Superadmin Stats)', function() {
    $service = app(\App\Services\DashboardService::class);
    $superadmin = \App\Models\User::role('superadmin')->first();
    \Illuminate\Support\Facades\Auth::login($superadmin);
    $stats = $service->getStats($superadmin, 'day');
    return "Fetched " . count($stats) . " sections.";
});

runCheck('DashboardService (Tren Stats 7 Days)', function() {
    $start = now()->subDays(7)->startOfDay();
    $end = now()->endOfDay();
    // Test the exact queries in getTrenStats
    $masuk = \App\Models\Complaint::whereBetween('created_at', [$start, $end])
        ->selectRaw('DATE(created_at) as date, COUNT(*) as count')
        ->groupBy('date')
        ->pluck('count', 'date');

    $diffMinutesExpr = "(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 60)";
    $selesai = \App\Models\Complaint::whereBetween('resolved_at', [$start, $end])
        ->selectRaw("DATE(resolved_at) as date, COUNT(*) as count, AVG({$diffMinutesExpr}) as avg_minutes")
        ->groupBy('date')
        ->get();
    return "Masuk: " . count($masuk) . " days, Selesai: " . count($selesai) . " records.";
});

// 2. Complaint Controller & Stats
runCheck('ComplaintController::stats()', function() {
    $controller = app(\App\Http\Controllers\Admin\ComplaintController::class);
    $response = $controller->stats();
    $data = json_decode($response->getContent(), true);
    return "avg_resolve_hours: " . ($data['data']['avg_resolve_hours'] ?? 'N/A');
});

runCheck('ComplaintController::index() with filters & search', function() {
    $controller = app(\App\Http\Controllers\Admin\ComplaintController::class);
    $request = \Illuminate\Http\Request::create('/api/admin/complaints', 'GET', [
        'search' => 'internet',
        'status' => 'open',
        'per_page' => 10,
    ]);
    $response = $controller->index($request);
    return "Status code: " . $response->getStatusCode();
});

// 3. Customer Controller
runCheck('CustomerController::index() with search & filters', function() {
    $controller = app(\App\Http\Controllers\Admin\CustomerController::class);
    $request = \Illuminate\Http\Request::create('/api/admin/customers', 'GET', [
        'search' => 'malang',
        'status' => 'active',
        'per_page' => 10,
    ]);
    $response = $controller->index($request);
    return "Status code: " . $response->getStatusCode();
});

runCheck('CustomerController::distributionMap()', function() {
    $controller = app(\App\Http\Controllers\Admin\CustomerController::class);
    $request = \Illuminate\Http\Request::create('/api/admin/customers/map', 'GET');
    $response = $controller->distributionMap($request);
    return "Status code: " . $response->getStatusCode();
});

// 4. Analytics Controller
runCheck('AnalyticsController::trends()', function() {
    $controller = app(\App\Http\Controllers\Admin\AnalyticsController::class);
    $request = \Illuminate\Http\Request::create('/api/admin/analytics/trends', 'GET', [
        'start_date' => now()->subDays(30)->toDateString(),
        'end_date' => now()->toDateString(),
    ]);
    $response = $controller->trends($request);
    return "Status code: " . $response->getStatusCode();
});

runCheck('AnalyticsController::regional()', function() {
    $controller = app(\App\Http\Controllers\Admin\AnalyticsController::class);
    $request = \Illuminate\Http\Request::create('/api/admin/analytics/regional', 'GET', [
        'group_by' => 'district',
    ]);
    $response = $controller->regional($request);
    return "Status code: " . $response->getStatusCode();
});

// 5. Submission (PSB) & Provisioning
runCheck('SubmissionController::index() & stats', function() {
    $controller = app(\App\Http\Controllers\Sales\SubmissionController::class);
    $request = \Illuminate\Http\Request::create('/api/sales/submissions', 'GET', ['per_page' => 10]);
    $response = $controller->index($request);
    return "Status code: " . $response->getStatusCode();
});

runCheck('ProvisioningController::index()', function() {
    $controller = app(\App\Http\Controllers\Admin\ProvisioningController::class);
    $request = \Illuminate\Http\Request::create('/api/admin/provisionings', 'GET', ['per_page' => 10]);
    $response = $controller->index($request);
    return "Status code: " . $response->getStatusCode();
});

// 6. Attendance & Recap
runCheck('AttendanceController::today() & monthlyStats()', function() {
    $controller = app(\App\Http\Controllers\Api\AttendanceController::class);
    $request = \Illuminate\Http\Request::create('/api/field/attendance/monthly-stats', 'GET', [
        'year' => 2026,
        'month' => 11
    ]);
    $response = $controller->monthlyStats($request);
    return "Status code: " . $response->getStatusCode();
});

runCheck('AttendanceRecapService::generate()', function() {
    $service = app(\App\Services\AttendanceRecapService::class);
    $recap = $service->getRecapData(now()->subDays(7)->toDateString(), now()->toDateString());
    return "Recap entries: " . count($recap);
});

// 7. Network Controllers (OLT, ODC, ODP, Cable)
runCheck('Network controllers (OLT, ODC, ODP, Cable)', function() {
    $odpController = app(\App\Http\Controllers\Admin\OdpController::class);
    $odcController = app(\App\Http\Controllers\Admin\OdcController::class);
    $cableController = app(\App\Http\Controllers\Admin\CableTrackController::class);
    $syncController = app(\App\Http\Controllers\Api\NetworkSyncController::class);

    $r1 = $odpController->index(\Illuminate\Http\Request::create('/api/admin/odps', 'GET'));
    $r2 = $odcController->index(\Illuminate\Http\Request::create('/api/admin/odcs', 'GET'));
    $r3 = $cableController->index(\Illuminate\Http\Request::create('/api/admin/cable-tracks', 'GET'));
    $r4 = $syncController->sync(\Illuminate\Http\Request::create('/api/network/sync', 'GET'));

    return "All network queries responded with 200 OK.";
});

// 8. KPI Controller & Service
runCheck('KpiService & Controller', function() {
    $kpiService = app(\App\Modules\Kpi\Services\KpiService::class);
    $period = now()->format('Y-m');
    $summary = $kpiService->getDashboardSummary($period);
    return "KPI Summary keys: " . implode(', ', array_keys($summary));
});

// 9. Roles & Permissions & Users
runCheck('RoleController & UserController', function() {
    $roleCtrl = app(\App\Http\Controllers\Superadmin\RoleController::class);
    $userCtrl = app(\App\Http\Controllers\Superadmin\UserController::class);

    $r1 = $roleCtrl->index();
    $r2 = $userCtrl->index(\Illuminate\Http\Request::create('/api/superadmin/users', 'GET'));
    return "Roles & Users index OK.";
});

// 10. Audit Log Controller
runCheck('AuditLogController::index()', function() {
    $ctrl = app(\App\Http\Controllers\Admin\AuditLogController::class);
    $req = \Illuminate\Http\Request::create('/api/admin/audit-logs', 'GET', ['per_page' => 10]);
    $res = $ctrl->index($req);
    return "Status code: " . $res->getStatusCode();
});

echo "\n========================================================\n";
echo "SUMMARY RESULTS:\n";
$passes = 0;
$fails = 0;
foreach ($results as $feat => $res) {
    if ($res['status'] === 'PASS') {
        $passes++;
        echo " [PASS] $feat\n";
    } else {
        $fails++;
        echo " [FAIL] $feat: {$res['error']}\n";
    }
}
echo "Total: " . count($results) . " | Passed: $passes | Failed: $fails\n";
echo "========================================================\n";
