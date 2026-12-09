<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$c = \App\Models\Complaint::where('ticket_number', 'COMP-20261122-0001')->first();
if ($c) {
    $c->status = \App\Enums\ComplaintStatus::RESOLVED;
    $c->review_status = 'pending_qa';
    $c->save();
    echo "Updated COMP-20261122-0001 status to resolved (pending_qa)\n";
}

// Update any complaints/tasks where phase_2 is completed
$complaints = \App\Models\Complaint::whereNotNull('phase_2_completed_at')
    ->where('status', \App\Enums\ComplaintStatus::PHASE_1_COMPLETED)
    ->get();
foreach ($complaints as $comp) {
    $comp->status = \App\Enums\ComplaintStatus::RESOLVED;
    if ($comp->review_status === 'none' || $comp->review_status === 'needs_review') {
        $comp->review_status = 'pending_qa';
    }
    $comp->save();
    echo "Updated complaint #{$comp->id} to resolved\n";
}

$tasks = \App\Models\Task::whereNotNull('phase_2_completed_at')
    ->whereIn('status', [\App\Enums\TaskStatus::PHASE_1_SUBMITTED])
    ->get();
foreach ($tasks as $t) {
    $t->status = \App\Enums\TaskStatus::COMPLETED;
    if ($t->review_status === 'none' || $t->review_status === 'needs_review') {
        $t->review_status = 'pending_qa';
    }
    $t->save();
    echo "Updated task #{$t->id} to completed\n";
}
