<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$admin = App\Models\User::where('name', 'like', '%Admin System%')->first() ?? App\Models\User::first();

$req = Illuminate\Http\Request::create('/api/complaints?page=1&per_page=10', 'GET');
$req->setUserResolver(fn() => $admin);
$ctrl = app(App\Http\Controllers\Admin\ComplaintController::class);
$res = $ctrl->index($req)->toResponse($req);
$json = json_decode($res->getContent(), true);
echo "=== GET /api/complaints ===\n";
dump(['status' => $res->getStatusCode(), 'data_count' => count($json['data'] ?? []), 'tickets' => array_map(fn($c) => [$c['ticket_number'], $c['status'], $c['assigned_team']], $json['data'] ?? [])]);

echo "=== WorkOrderService counts & tabs for Admin ===\n";
$woSvc = app(App\Services\WorkOrderService::class);
$counts = $woSvc->getWorkOrderCounts($admin);
$all = $woSvc->getTechnicianWorkOrders($admin);
dump(['counts' => $counts]);
foreach ($all as $w) {
    dump([$w['ticket_number'], 'status' => $w['status'], 'review_status' => $w['review_status'], 'tab_category' => $w['tab_category'], 'is_admin_finalized' => $w['is_admin_finalized'], 'is_qa_expired' => $w['is_qa_expired']]);
}
