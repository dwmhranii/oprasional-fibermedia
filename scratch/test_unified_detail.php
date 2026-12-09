<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$ctrl = app(\App\Http\Controllers\Api\DispatchController::class);
$res = $ctrl->unifiedDetail('complaint', 2);
echo json_encode($res->response()->getData(true), JSON_PRETTY_PRINT);
