<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$c = App\Models\Complaint::where('ticket_number', 'COMP-2026-00002')->first();
if (!$c) {
    echo "Not found\n";
    exit(1);
}

echo "BEFORE:\n";
echo json_encode([
    'ticket_number' => $c->ticket_number,
    'status' => $c->status,
    'review_status' => $c->review_status,
    'reviewed_by' => $c->reviewed_by,
    'reviewed_at' => $c->reviewed_at,
    'review_note' => $c->review_note,
    'phase_1_completed_at' => $c->phase_1_completed_at,
    'qa_submitted_at' => $c->qa_submitted_at,
    'qa_deadline_at' => $c->qa_deadline_at,
], JSON_PRETTY_PRINT) . "\n";

// Reset to unreviewed state
$c->review_status = 'none';
$c->reviewed_by = null;
$c->reviewed_at = null;
$c->review_note = null;
$c->qa_submitted_at = null;
$c->qa_deadline_at = null;
$c->qa_bypassed_timeout = false;
$c->save();

Illuminate\Support\Facades\DB::table('ticket_events')
    ->where('eventable_type', App\Models\Complaint::class)
    ->where('eventable_id', $c->id)
    ->where('event', 'review_approved')
    ->delete();

echo "AFTER RESET:\n";
$c->refresh();
echo json_encode([
    'ticket_number' => $c->ticket_number,
    'status' => $c->status,
    'review_status' => $c->review_status,
    'reviewed_by' => $c->reviewed_by,
    'reviewed_at' => $c->reviewed_at,
], JSON_PRETTY_PRINT) . "\n";
