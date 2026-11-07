<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$registry = app(App\Services\PermissionRegistry::class);
foreach ($registry->getAll() as $key => $data) {
    echo sprintf("%-30s | %s\n", $key, implode(', ', $data['default_roles'] ?? []));
}

