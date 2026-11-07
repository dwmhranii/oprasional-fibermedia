<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;

$roles = Role::with('permissions')->get();
foreach ($roles as $r) {
    echo "=== ROLE: {$r->name} (id: {$r->id}) ===\n";
    $perms = $r->permissions->pluck('name')->sort()->values()->toArray();
    echo implode(', ', $perms) . "\n\n";
}

