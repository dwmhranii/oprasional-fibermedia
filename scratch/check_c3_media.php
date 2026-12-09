<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$c = \App\Models\Complaint::find(3);
echo "Complaint 3 data:\n";
echo "Evidence: " . json_encode($c->evidence) . "\n";
echo "Customer Signature Path: " . json_encode($c->customer_signature_path) . "\n";
echo "Photos: " . json_encode($c->photos) . "\n";
echo "Completion notes: " . json_encode($c->completion_notes) . "\n";
echo "Phase 1 completed at: " . json_encode($c->phase_1_completed_at) . "\n";

echo "Media items (" . $c->media()->count() . "):\n";
foreach ($c->media()->get() as $m) {
    echo "  ID: {$m->id} | Kind: {$m->kind} | Path: {$m->path} | URL: {$m->url}\n";
}

$u = \App\Models\User::where('role', 'qa')->first();
echo "QA User: " . ($u ? "{$u->id} - {$u->name}" : "none") . "\n";
if ($u) {
    $wos = app(\App\Services\WorkOrderService::class)->getTechnicianWorkOrders($u);
    foreach ($wos as $wo) {
        if ($wo['raw_id'] === 3) {
            echo "Formatted WO for QA:\n";
            echo "  photo_before_url: " . $wo['photo_before_url'] . "\n";
            echo "  photo_after_url: " . $wo['photo_after_url'] . "\n";
            echo "  customer_signature_url: " . $wo['customer_signature_url'] . "\n";
            echo "  phase1_data: " . json_encode($wo['phase1_data']) . "\n";
            echo "  phase2_requirements: " . json_encode($wo['phase2_requirements']) . "\n";
        }
    }
}
