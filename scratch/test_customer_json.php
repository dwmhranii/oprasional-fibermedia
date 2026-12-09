<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$controller = app(\App\Http\Controllers\Admin\CustomerController::class);
$request = \Illuminate\Http\Request::create('/api/customers', 'GET', ['per_page' => 2]);
$res = $controller->index($request);
$json = json_decode(json_encode($res->response()->getData()), true);
echo json_encode(array_slice($json['data'] ?? [], 0, 1), JSON_PRETTY_PRINT);
