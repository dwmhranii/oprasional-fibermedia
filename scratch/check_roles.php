<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$roles = \Spatie\Permission\Models\Role::all()->pluck('name');
echo "Roles: " . $roles->implode(', ') . "\n";
$users = \App\Models\User::with('roles')->get();
foreach ($users as $u) {
    echo "User #{$u->id} ({$u->name}) - Roles: " . $u->roles->pluck('name')->implode(', ') . "\n";
}
