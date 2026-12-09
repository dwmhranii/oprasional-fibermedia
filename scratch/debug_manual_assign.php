<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$task = App\Models\Task::where('task_number', 'TSK-20261112-1FXN')->first();
$team = App\Models\Team::where('name', 'Team B')->first() ?? App\Models\Team::first();
$user = App\Models\User::where('email', 'ilike', 'superadmin%')->first();

$dispatchService = app(App\Modules\Dispatch\Services\DispatchService::class);

try {
    echo "Calling assignManual on Task #{$task->id}...\n";
    $result = $dispatchService->assignManual(
        $task,
        'psb',
        $team,
        'Testing manual assignment',
        $user->id
    );
    echo "SUCCESS:\n";
    print_r($result);
} catch (\Throwable $e) {
    echo "EXCEPTION CAUGHT:\n";
    echo get_class($e) . ': ' . $e->getMessage() . "\n";
    echo "File: " . $e->getFile() . ':' . $e->getLine() . "\n";
    echo $e->getTraceAsString() . "\n";
}
