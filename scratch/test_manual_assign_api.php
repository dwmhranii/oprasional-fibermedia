<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$user = App\Models\User::where('email', 'ilike', 'superadmin%')->first();
$token = $user->createToken('test')->plainTextToken;

$payload = [
    'ticket_type' => 'psb',
    'ticket_id' => 2,
    'team_id' => 2,
    'reason' => 'Penugasan manual tim oleh admin',
];

$ch = curl_init('http://127.0.0.1:8000/api/dispatch/manual-assign');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Authorization: Bearer ' . $token,
    'Accept: application/json',
    'Content-Type: application/json',
]);

$res = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
echo "HTTP Status: $httpCode\n";
echo "Response: $res\n";
