<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

\Illuminate\Support\Facades\DB::listen(function($q) {
    echo $q->time . "ms: " . $q->sql . "\n";
});

$start = microtime(true);
$ctrl = app(App\Http\Controllers\Api\DispatchController::class);
$res = $ctrl->getPendingTickets();
$duration = (microtime(true) - $start) * 1000;
echo "\nTotal execution time: " . round($duration, 2) . " ms\n";
