<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$c = App\Models\Complaint::where('ticket_number', 'COMP-2026-00002')->first();
if ($c) {
    $c->review_status = null;
    $c->reviewed_by = null;
    $c->reviewed_at = null;
    $c->review_note = null;
    $c->save();

    DB::table('ticket_events')
        ->where('eventable_type', 'App\\Models\\Complaint')
        ->where('eventable_id', 2)
        ->where('event', 'review_approved')
        ->delete();

    echo "COMP-2026-00002 successfully reset to pending_customer with null review_status.\n";
} else {
    echo "Not found\n";
}
