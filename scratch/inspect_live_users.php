<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$users = App\Models\User::with('roles:id,name')->get(['id', 'name', 'email', 'status']);
echo json_encode($users->map(fn ($u) => [
    'id' => $u->id,
    'name' => $u->name,
    'email' => $u->email,
    'status' => $u->status,
    'roles' => $u->roles->pluck('name')->values()->all(),
])->toArray(), JSON_PRETTY_PRINT) . "\n\n";

echo "PostgreSQL customers indexes:\n";
$idxs = DB::select("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'customers'");
echo json_encode($idxs, JSON_PRETTY_PRINT) . "\n";
