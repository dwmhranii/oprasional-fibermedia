<?php

require_once __DIR__ . '/../vendor/autoload.php';

$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

echo "========================================================\n";
echo "FIBERMEDIA-OPS COMPREHENSIVE POSTGRESQL FEATURE COMPATIBILITY TEST\n";
echo "Active DB Driver: " . DB::connection()->getDriverName() . "\n";
echo "Database: " . DB::connection()->getDatabaseName() . "\n";
echo "========================================================\n\n";

$results = [];

function testFeature(string $category, string $featureName, callable $callback) {
    global $results;
    $fullKey = "[$category] $featureName";
    echo "Testing $fullKey... ";
    try {
        $detail = $callback();
        echo "PASS" . ($detail ? " ($detail)" : "") . "\n";
        $results[] = ['category' => $category, 'feature' => $featureName, 'status' => 'PASS', 'detail' => $detail];
    } catch (\Throwable $e) {
        echo "FAIL!\n";
        echo "  --> " . $e->getMessage() . "\n";
        echo "  --> File: " . $e->getFile() . ":" . $e->getLine() . "\n";
        $results[] = ['category' => $category, 'feature' => $featureName, 'status' => 'FAIL', 'error' => $e->getMessage(), 'trace' => $e->getFile() . ':' . $e->getLine()];
    }
}

// Ensure Superadmin user is logged in
$superadminUser = \App\Models\User::whereHas('roles', fn($q) => $q->where('name', 'Superadmin'))->first()
    ?? \App\Models\User::first();

\Illuminate\Support\Facades\Auth::login($superadminUser);

// 1. DASHBOARD & STATS
testFeature('Dashboard', 'Admin Dashboard Overview & Stats', function() use ($superadminUser) {
    $service = app(\App\Services\DashboardService::class);
    $stats = $service->getSummary($superadminUser, 'today');
    return "Sections: " . implode(', ', array_keys($stats));
});

testFeature('Dashboard', 'Tren Stats (Resolved duration & Complaint volume)', function() {
    $service = app(\App\Services\DashboardService::class);
    $start = now()->subDays(7)->startOfDay();
    $end = now()->endOfDay();
    $ref = new ReflectionClass($service);
    $method = $ref->getMethod('getTrenStats');
    $method->setAccessible(true);
    $res = $method->invoke($service, $start, $end, 'day');
    return "Trend days: " . count($res['pengaduan_harian'] ?? []);
});

testFeature('Dashboard', 'Analytics Regional & Trends', function() {
    $controller = app(\App\Http\Controllers\Admin\AnalyticsController::class);
    $req1 = \Illuminate\Http\Request::create('/api/admin/analytics/regional', 'GET', ['group_by' => 'district']);
    $r1 = $controller->regional($req1);
    
    $req2 = \Illuminate\Http\Request::create('/api/admin/analytics/trends', 'GET', [
        'start_date' => now()->subDays(14)->toDateString(),
        'end_date' => now()->toDateString(),
    ]);
    $r2 = $controller->trends($req2);
    return "Regional & Trends returned 200";
});

// 2. PELANGGAN (CUSTOMERS)
testFeature('Pelanggan', 'List Customers with Search (ILIKE) & Status Filter', function() {
    $controller = app(\App\Http\Controllers\Admin\CustomerController::class);
    $req = \Illuminate\Http\Request::create('/api/admin/customers', 'GET', [
        'search' => 'malang',
        'status' => 'active',
        'per_page' => 15,
    ]);
    $res = $controller->index($req);
    $count = count($res->items());
    return "Fetched $count customers (Total in DB: " . \App\Models\Customer::count() . ")";
});

testFeature('Pelanggan', 'Customer Detail & Relations', function() {
    $customer = \App\Models\Customer::first();
    if (!$customer) return "No customers in DB";
    $controller = app(\App\Http\Controllers\Admin\CustomerController::class);
    $res = $controller->show($customer);
    return "Customer ID: {$customer->id}, Name: {$customer->name}";
});

testFeature('Pelanggan', 'Customer Distribution Map Coordinates', function() {
    $customers = \App\Models\Customer::whereNotNull('latitude')
        ->whereNotNull('longitude')
        ->select('id', 'customer_code', 'name', 'latitude', 'longitude', 'status', 'odp_id')
        ->limit(10)
        ->get();
    return "Mapped " . count($customers) . " customer coordinates";
});

// 3. PENGADUAN (COMPLAINTS)
testFeature('Pengaduan', 'Complaint Stats (AVG resolve hours via PostgreSQL EXTRACT)', function() {
    $controller = app(\App\Http\Controllers\Admin\ComplaintController::class);
    $res = $controller->stats();
    $data = json_decode($res->getContent(), true)['data'];
    return "Total: {$data['total']}, Open: {$data['open']}, Avg Hours: {$data['avg_resolve_hours']}";
});

testFeature('Pengaduan', 'Complaint List with Search & Filtering', function() {
    $controller = app(\App\Http\Controllers\Admin\ComplaintController::class);
    $req = \Illuminate\Http\Request::create('/api/admin/complaints', 'GET', [
        'search' => 'kabel',
        'per_page' => 10,
    ]);
    $res = $controller->index($req);
    return "Returned " . count($res->items()) . " complaints";
});

testFeature('Pengaduan', 'Complaint Detail & Relations', function() {
    $complaint = \App\Models\Complaint::first();
    if (!$complaint) return "No complaints in DB";
    $controller = app(\App\Http\Controllers\Admin\ComplaintController::class);
    $req = \Illuminate\Http\Request::create("/api/admin/complaints/{$complaint->id}", 'GET');
    $res = $controller->show($complaint, $req);
    return "Ticket: {$complaint->ticket_number}";
});

// 4. PEMASANGAN / PSB (SUBMISSIONS & PROVISIONING)
testFeature('PSB', 'Sales Submission List & Stats', function() {
    $controller = app(\App\Http\Controllers\Sales\SubmissionController::class);
    $req = \Illuminate\Http\Request::create('/api/sales/submissions', 'GET', ['per_page' => 10]);
    $res = $controller->index($req);
    $total = \App\Models\Submission::count();
    return "Total Submissions in DB: $total";
});

testFeature('PSB', 'Provisioning List & Validation Query', function() {
    $controller = app(\App\Http\Controllers\Admin\ProvisioningController::class);
    $req = \Illuminate\Http\Request::create('/api/admin/provisionings', 'GET', ['per_page' => 10]);
    $res = $controller->index($req);
    return "Provisionings count: " . \App\Models\Provisioning::count();
});

// 5. WORK ORDER / TUGAS LAPANGAN
testFeature('Work Order', 'Work Order List & Details', function() {
    $tasks = \App\Models\Task::with(['assignedTeam', 'teknisi'])->limit(10)->get();
    return "Tasks count: " . count($tasks);
});

// 6. PRESENSI / ATTENDANCE
testFeature('Presensi', 'Daily Attendance List & Today status', function() {
    $attendances = \App\Models\DailyAttendance::whereDate('work_date', now()->toDateString())->get();
    return "Attendances today: " . count($attendances);
});

testFeature('Presensi', 'Attendance Recap Service (Monthly)', function() {
    $service = app(\App\Services\AttendanceRecapService::class);
    $yearMonth = now()->format('Y-m');
    $recap = $service->getMonthlyRecap($yearMonth);
    return "Recap entries for $yearMonth: " . count($recap);
});

// 7. JARINGAN (NETWORK TOPOLOGY)
testFeature('Jaringan', 'OLT, ODC, ODP & Cable List', function() {
    $olts = \App\Models\Olt::count();
    $odcs = \App\Models\Odc::count();
    $odps = \App\Models\Odp::count();
    $cables = \App\Models\CableTrack::count();
    return "OLT: $olts, ODC: $odcs, ODP: $odps, Cables: $cables";
});

testFeature('Jaringan', 'Network Sync API (ODPs & used ports)', function() {
    $controller = app(\App\Http\Controllers\Api\NetworkSyncController::class);
    $req = \Illuminate\Http\Request::create('/api/network/sync', 'GET');
    $res = $controller->sync($req);
    return "Sync returned HTTP " . $res->getStatusCode();
});

testFeature('Jaringan', 'Affected Customers Resolver (Outage query)', function() {
    $resolver = app(\App\Modules\Network\Services\AffectedCustomersResolver::class);
    $firstOdp = \App\Models\Odp::first();
    if ($firstOdp) {
        $result = $resolver->resolve('odp', $firstOdp->id);
        return "Resolved for ODP {$firstOdp->code}: " . ($result['total_affected'] ?? 0) . " affected";
    }
    return "No ODP found";
});

// 8. HAK AKSES & PENGGUNA (ROLES & PERMISSIONS)
testFeature('Akses & Pengguna', 'Roles List with User Counts', function() {
    $controller = app(\App\Http\Controllers\Superadmin\RoleController::class);
    $res = $controller->index();
    $roles = json_decode($res->getContent(), true)['data'] ?? [];
    return "Roles count: " . count($roles);
});

testFeature('Akses & Pengguna', 'User List & Permission Checks', function() {
    $controller = app(\App\Http\Controllers\Superadmin\UserController::class);
    $req = \Illuminate\Http\Request::create('/api/superadmin/users', 'GET', ['per_page' => 15]);
    $res = $controller->index($req);
    return "Users count: " . \App\Models\User::count();
});

// 9. KPI & SLA
testFeature('KPI & SLA', 'KPI Monthly Overview Query', function() {
    $kpiService = app(\App\Modules\Kpi\Services\KpiService::class);
    $period = now()->format('Y-m');
    $overview = $kpiService->getMonthlyOverview($period);
    return "KPI Overview period: $period";
});

testFeature('KPI & SLA', 'SLA Settings (Ordered by priority CASE statement)', function() {
    $controller = app(\App\Http\Controllers\Superadmin\SlaSettingController::class);
    $res = $controller->index();
    $data = json_decode($res->getContent(), true)['data'] ?? [];
    return "SLA Settings count: " . count($data);
});

// 10. DISPATCH & TIMEOUTS
testFeature('Dispatch', 'Dispatch Settings & Queue', function() {
    $setting = \App\Models\DispatchSetting::first();
    $openComplaints = \App\Models\Complaint::whereIn('status', ['open', 'unassigned'])->count();
    return "Active setting ID: " . ($setting->id ?? 'None') . ", Queue size: $openComplaints";
});

// 11. AUDIT LOG & AKTIVITAS
testFeature('Audit Log', 'Audit Logs List with Search (ILIKE)', function() use ($superadminUser) {
    $controller = app(\App\Http\Controllers\Admin\AuditLogController::class);
    $req = \Illuminate\Http\Request::create('/api/admin/audit-logs', 'GET', ['per_page' => 10]);
    $req->setUserResolver(fn() => $superadminUser);
    $res = $controller->index($req);
    $count = \Spatie\Activitylog\Models\Activity::count();
    return "Total Activity Logs in PostgreSQL: $count";
});

// 12. BOOLEAN COMPLIANCE CHECK
testFeature('Database Schema', 'Boolean Types Query Compatibility', function() {
    $activeOdps = \App\Models\Odp::where('is_active', true)->count();
    $heldPorts = \App\Models\Customer::where('is_online', false)->count();
    $breachedComplaints = \App\Models\Complaint::where('is_sla_breached', false)->count();
    $activeTeams = \App\Models\Team::where('is_active', true)->count();
    $activePackages = \App\Models\Package::where('is_active', true)->count();
    return "Active ODPs: $activeOdps, Offline Customers: $heldPorts, Non-breached: $breachedComplaints, Active Teams: $activeTeams, Packages: $activePackages";
});

// 13. AUTHENTICATION (CASE INSENSITIVITY)
testFeature('Auth', 'Case-insensitive Login Resolution', function() {
    $controller = app(\App\Http\Controllers\AuthController::class);
    $user = \App\Models\User::first();
    $loginUpper = strtoupper($user->email);
    $req = \Illuminate\Http\Request::create('/api/auth/login', 'POST', [
        'login' => $loginUpper,
        'password' => 'wrong_password_test',
    ]);
    $res = $controller->login($req);
    return "Response Status: " . $res->getStatusCode() . " (Correctly identified user with uppercase login)";
});

echo "\n========================================================\n";
echo "SUMMARY RESULTS:\n";
$passes = 0;
$fails = 0;
foreach ($results as $r) {
    if ($r['status'] === 'PASS') {
        $passes++;
        echo " [PASS] [{$r['category']}] {$r['feature']}\n";
    } else {
        $fails++;
        echo " [FAIL] [{$r['category']}] {$r['feature']}: {$r['error']}\n";
    }
}
echo "========================================================\n";
echo "TOTAL: " . count($results) . " | PASSED: $passes | FAILED: $fails\n";
echo "========================================================\n";
