<?php
require 'd:/Project/FIbermedia Project/Fibermedia-Ops/vendor/autoload.php';
$app = require 'd:/Project/FIbermedia Project/Fibermedia-Ops/bootstrap/app.php';
$kernel = $app->make('Illuminate\Contracts\Console\Kernel');
$kernel->bootstrap();

$user = \App\Models\User::where('email', 'teknisi.c1@fibermedia.test')->first();
echo "User: {$user->name} | Roles: " . $user->roles->pluck('name')->join(', ') . "\n";
echo "Can tasks.update_status? " . ($user->can('tasks.update_status') ? 'YES' : 'NO') . "\n";
echo "Can complaints.update_status? " . ($user->can('complaints.update_status') ? 'YES' : 'NO') . "\n";

// Check permissions
$permissions = $user->getAllPermissions()->pluck('name');
echo "All Permissions: " . $permissions->join(', ') . "\n";
