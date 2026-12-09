<?php
require 'd:/Project/FIbermedia Project/Fibermedia-Ops/vendor/autoload.php';
$app = require 'd:/Project/FIbermedia Project/Fibermedia-Ops/bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$c = \App\Models\Complaint::find(3);
echo "Complaint 3 Status: " . ($c->status?->value ?? $c->status) . "\n";
echo "Review Status: " . ($c->review_status ?? 'NULL') . "\n";
echo "QA Submitted At: " . ($c->qa_submitted_at ?? 'NULL') . "\n";
echo "QA Deadline At: " . ($c->qa_deadline_at ?? 'NULL') . "\n";
echo "QA Reviewed At: " . ($c->qa_reviewed_at ?? 'NULL') . "\n";
echo "Now: " . now()->toIso8601String() . "\n";
echo "isQaExpired: " . ($c->isQaExpired() ? 'YES' : 'NO') . "\n";
echo "qa_bypassed_timeout: " . ($c->qa_bypassed_timeout ? 'YES' : 'NO') . "\n";
$ds = \App\Models\DispatchSetting::getEffective();
echo "Effective QA Timeout Setting: " . ($ds['qa_timeout_menit'] ?? 15) . " minutes\n";
echo "Effective QA Checking Enabled: " . ($ds['qa_checking_enabled'] ? 'YES' : 'NO') . "\n";
echo "Phase 1 Completed At: " . ($c->phase_1_completed_at ?? 'NULL') . "\n";
echo "Media Count: " . $c->media()->count() . "\n";
foreach ($c->media as $m) {
    echo "Media: ID {$m->id} | Category: {$m->category} | Path: {$m->path}\n";
}
echo "Phase 2 Requirements Count: " . $c->phase2Requirements()->count() . "\n";
foreach ($c->phase2Requirements as $r) {
    echo "Req: User {$r->user_id} | Completed: " . ($r->completed_at ?? 'NULL') . "\n";
}
