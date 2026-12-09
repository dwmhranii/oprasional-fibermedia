<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$user = App\Models\User::where('email', 'like', '%superadmin%')->first() ?? App\Models\User::first();
$woService = new App\Services\WorkOrderService();
$wos = $woService->getTechnicianWorkOrders($user, ['tab' => 'all']);
echo "Total WO: " . $wos->count() . PHP_EOL;
foreach ($wos as $wo) {
    echo "Ticket: " . $wo['ticket_number'] . " | status: " . $wo['status'] . " | tab_category: " . $wo['tab_category'] . " | assigned_team: " . $wo['assigned_team'] . " | assigned_team_id: " . ($wo['assigned_team_id'] ?? 'null') . " | is_paused: " . ($wo['is_paused'] ? 'true' : 'false') . " | is_sla_breached: " . ($wo['is_sla_breached'] ? 'true' : 'false') . " | review_status: " . $wo['review_status'] . PHP_EOL;
}
$counts = $woService->getWorkOrderCounts($user);
print_r($counts);
