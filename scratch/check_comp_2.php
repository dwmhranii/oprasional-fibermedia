<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$c = App\Models\Complaint::where('ticket_number', 'COMP-2026-00002')->first();
if ($c) {
    echo json_encode([
        'id' => $c->id,
        'ticket_number' => $c->ticket_number,
        'status' => $c->status,
        'review_status' => $c->review_status,
        'reviewed_by' => $c->reviewed_by,
        'reviewed_at' => $c->reviewed_at,
        'phase_1_completed_at' => $c->phase_1_completed_at,
        'assigned_team' => $c->assigned_team,
    ], JSON_PRETTY_PRINT);
} else {
    echo 'Not found';
}
