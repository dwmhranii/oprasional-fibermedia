<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$users = App\Models\User::where('email', 'like', '%qa%')->orWhere('name', 'like', '%qa%')->get(['id', 'name', 'email', 'phone', 'status', 'team']);
echo "QA users:\n" . json_encode($users->toArray(), JSON_PRETTY_PRINT) . "\n\n";

$qa = $users->first();
if ($qa) {
    echo "QA roles: " . implode(', ', $qa->getRoleNames()->toArray()) . "\n\n";
    $tokens = DB::table('personal_access_tokens')->where('tokenable_id', $qa->id)->get(['id', 'name', 'last_used_at', 'expires_at', 'created_at']);
    echo "QA tokens:\n" . json_encode($tokens->toArray(), JSON_PRETTY_PRINT) . "\n\n";

    $devices = DB::table('devices')->where('user_id', $qa->id)->get();
    echo "QA devices:\n" . json_encode($devices->toArray(), JSON_PRETTY_PRINT) . "\n";
}
