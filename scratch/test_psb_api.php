<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$user = App\Models\User::where('email', 'ilike', 'superadmin%')->first();
$token = $user->createToken('test')->plainTextToken;
echo "TOKEN: " . $token . PHP_EOL;

$urls = [
    '/api/submissions?status=pending&per_page=1',
    '/api/provisionings?queue_tab=installation&per_page=1',
    '/api/provisionings?queue_tab=qa_validation&per_page=1',
    '/api/provisionings?page=1&per_page=10&queue_tab=installation&status=all&bfass_status=all&sort_order=desc',
    '/api/teams',
];

foreach ($urls as $path) {
    $ch = curl_init('http://127.0.0.1:8000' . $path);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $token, 'Accept: application/json']);
    $start = microtime(true);
    $res = curl_exec($ch);
    $duration = round((microtime(true) - $start) * 1000, 2);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    echo "[$httpCode] ($duration ms) $path\n";
    if ($httpCode !== 200) {
        echo "Error response: " . substr($res, 0, 500) . "\n";
    }
}
