<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$user = App\Models\User::role('Superadmin')->first();
if (!$user) {
    echo "No user with Superadmin role found!\n";
    $all = App\Models\User::all();
    foreach ($all as $u) {
        echo "User #{$u->id}: {$u->name} ({$u->email}) - Roles: " . implode(', ', $u->roles->pluck('name')->toArray()) . "\n";
    }
    exit(1);
}

$token = $user->createToken('debug-token')->plainTextToken;
file_put_contents(__DIR__ . '/token.json', json_encode([
    'token' => $token,
    'user' => [
        'id' => $user->id,
        'name' => $user->name,
        'email' => $user->email,
        'role' => 'Superadmin',
        'roles' => ['Superadmin'],
        'permissions' => $user->getAllPermissions()->pluck('name')->toArray()
    ]
], JSON_PRETTY_PRINT));
echo "Token generated for Superadmin: {$user->name} ({$user->email}) in scratch/token.json\n";
