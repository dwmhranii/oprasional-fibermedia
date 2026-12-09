<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$teamC = App\Models\Team::where('name', 'Team C')->first();
$tm = $teamC ? $teamC->members()->first() : null;
$user = $tm ? App\Models\User::find($tm->user_id) : App\Models\User::first();
dump(['user' => $user?->name, 'id' => $user?->id]);

$svc = app(App\Services\WorkOrderService::class);
$wos = $svc->getTechnicianWorkOrders($user);
dump(['count' => count($wos)]);
foreach ($wos as $w) {
    if ($w['ticket_number'] === 'COMP-20261122-0001') {
        dump([
            'wo_status' => $w['status'],
            'wo_tab' => $w['tab_category'],
            'wo_review_status' => $w['review_status'],
            'phase_1_done' => $w['phase_1_done'],
            'phase_2_done' => $w['phase_2_done'],
            'qa_submitted_at' => $w['qa_submitted_at'],
        ]);
    }
}
