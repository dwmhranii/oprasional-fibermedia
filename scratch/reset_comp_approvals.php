<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();
$c = App\Models\Complaint::where('ticket_number', 'COMP-20261122-0001')->first();
if ($c) {
    $c->admin_evidence_approvals = null;
    $c->save();
}
echo "Reset COMP-20261122-0001 admin_evidence_approvals to null\n";
