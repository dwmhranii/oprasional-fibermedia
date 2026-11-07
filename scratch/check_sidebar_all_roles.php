<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\User;
use App\Services\MenuService;

$menuService = app(MenuService::class);

$roleUsers = [
    'Superadmin' => User::where('email', 'superadmin@example.com')->first(),
    'Admin' => User::where('email', 'admin@example.com')->first(),
    'NOC' => User::where('email', 'noc@example.com')->first(),
    'Teknisi' => User::where('email', 'teknisi@example.com')->first(),
    'Sales' => User::where('email', 'sales@example.com')->first(),
    'Collector' => User::where('email', 'collector@example.com')->first(),
];

foreach ($roleUsers as $roleName => $user) {
    if (! $user) {
        echo "User for role {$roleName} not found!\n";
        continue;
    }
    echo "========================================\n";
    echo "ROLE: {$roleName} (User: {$user->email})\n";
    echo "========================================\n";

    $tree = $menuService->getMenuTree($user);
    foreach ($tree as $group) {
        $gName = $group['group'] ?: '(Utama)';
        echo " [Group: {$gName}]\n";
        foreach ($group['items'] as $item) {
            echo "   * {$item['title']} -> {$item['route']}\n";
            if (! empty($item['tabs'])) {
                foreach ($item['tabs'] as $tab) {
                    echo "       - Tab: {$tab['title']} ({$tab['route']})\n";
                }
            }
        }
    }
    echo "\n";
}

