<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

foreach (App\Models\Complaint::all() as $c) {
    dump([
        'ticket' => $c->ticket_number,
        'status' => $c->status?->value ?? $c->status,
        'review_status' => $c->review_status,
        'qa_deadline_at' => $c->qa_deadline_at?->toIso8601String(),
        'is_qa_expired' => $c->isQaExpired(),
        'qa_bypassed_timeout' => $c->qa_bypassed_timeout,
        'verified_at' => $c->verified_at?->toIso8601String(),
        'resolved_at' => $c->resolved_at?->toIso8601String(),
        'closed_at' => $c->closed_at?->toIso8601String(),
        'phase_2_completed_at' => $c->phase_2_completed_at?->toIso8601String(),
    ]);
}
foreach (App\Models\Task::all() as $t) {
    dump([
        'task' => $t->task_number,
        'status' => $t->status?->value ?? $t->status,
        'review_status' => $t->review_status,
        'qa_deadline_at' => $t->qa_deadline_at?->toIso8601String(),
        'is_qa_expired' => $t->isQaExpired(),
        'completed_at' => $t->completed_at?->toIso8601String(),
    ]);
}
