<?php
require 'd:/Project/FIbermedia Project/Fibermedia-Ops/vendor/autoload.php';
$app = require 'd:/Project/FIbermedia Project/Fibermedia-Ops/bootstrap/app.php';
$kernel = $app->make('Illuminate\Contracts\Console\Kernel');
$kernel->bootstrap();

$user = \App\Models\User::where('email', 'teknisi.c1@fibermedia.test')->first();
$ticket = \App\Models\Complaint::find(3);

$workflow = app(\App\Modules\Field\Services\PhaseWorkflowService::class);
try {
    $res = $workflow->submitPhase1($ticket, $user, [
        'photo_before' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'photo_after' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'notes' => 'Pengerjaan selesai',
        'latitude' => -8.1145,
        'longitude' => 112.6420,
    ]);
    echo "Success! Result: " . json_encode($res) . "\n";
} catch (\Throwable $e) {
    echo "Error: " . $e->getMessage() . "\n" . $e->getTraceAsString() . "\n";
}
