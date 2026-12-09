<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$user = \App\Models\User::where('email', 'superadmin@example.com')->first();
$request = Illuminate\Http\Request::create('/api/customers/map-points', 'GET');
$request->setUserResolver(fn() => $user);

$controller = $app->make(\App\Http\Controllers\Admin\CustomerController::class);
$response = $controller->mapPoints($request);

echo "Status Code: " . $response->getStatusCode() . "\n";
$data = json_decode($response->getContent(), true);
echo "Success: " . ($data['success'] ? 'true' : 'false') . "\n";
echo "Total Points: " . ($data['total'] ?? 0) . "\n";
if (!empty($data['data'])) {
    echo "First 3 items:\n";
    print_r(array_slice($data['data'], 0, 3));
}
