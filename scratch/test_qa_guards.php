<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$user = App\Models\User::first();
$ticket = App\Models\Complaint::where('ticket_number', 'COMP-2026-00002')->first();

$workflowService = app(App\Modules\Field\Services\PhaseWorkflowService::class);

echo "User: " . $user->name . " (" . $user->email . ")\n";
echo "Ticket: " . $ticket->ticket_number . ", Status: " . ($ticket->status->value ?? $ticket->status) . ", Review Status: " . $ticket->review_status . "\n\n";

echo "1. Testing QA Approval guard on COMP-2026-00002:\n";
try {
    $workflowService->approveReview($ticket, $user);
    echo "FAIL: Expected exception was not thrown!\n";
} catch (\DomainException $e) {
    echo "SUCCESS: Caught expected DomainException: " . $e->getMessage() . "\n";
}

echo "\n2. Testing Admin Solve guard on COMP-2026-00002:\n";
try {
    $workflowService->completeTicket($ticket, $user);
    echo "FAIL: Expected exception was not thrown!\n";
} catch (\DomainException $e) {
    echo "SUCCESS: Caught expected DomainException: " . $e->getMessage() . "\n";
}

echo "\n3. Testing QA Rework guard on COMP-2026-00002:\n";
try {
    $workflowService->reworkReview($ticket, $user, 'Alasan perbaikan');
    echo "FAIL: Expected exception was not thrown!\n";
} catch (\DomainException $e) {
    echo "SUCCESS: Caught expected DomainException: " . $e->getMessage() . "\n";
}

echo "\n4. Testing QA Flag guard on COMP-2026-00002:\n";
try {
    $workflowService->flagReview($ticket, $user, 'Alasan bermasalah');
    echo "FAIL: Expected exception was not thrown!\n";
} catch (\DomainException $e) {
    echo "SUCCESS: Caught expected DomainException: " . $e->getMessage() . "\n";
}
