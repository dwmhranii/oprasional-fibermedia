<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$c = App\Models\Complaint::where('ticket_number', 'COMP-2026-00002')->first();
if (!$c) {
    echo "Complaint not found\n";
    exit;
}
echo json_encode([
    'id' => $c->id,
    'ticket_number' => $c->ticket_number,
    'status' => $c->status?->value ?? (string) $c->status,
    'sla_paused_at' => $c->sla_paused_at,
    'sla_resolve_due_at' => $c->sla_resolve_due_at,
    'is_sla_breached' => $c->is_sla_breached,
    'review_status' => $c->review_status,
    'phase_1_completed_at' => $c->phase_1_completed_at,
    'logs' => $c->logs()->latest()->take(5)->get()->toArray(),
], JSON_PRETTY_PRINT);
