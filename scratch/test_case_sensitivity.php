<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$emailUpper = 'SUPERADMIN@fibermedia.co.id';
$emailLower = 'superadmin@fibermedia.co.id';

echo "1. Exact where('email', 'superadmin@fibermedia.co.id'): " . (App\Models\User::where('email', $emailLower)->exists() ? "MATCH" : "NO MATCH") . "\n";
echo "2. Exact where('email', 'SUPERADMIN@fibermedia.co.id'): " . (App\Models\User::where('email', $emailUpper)->exists() ? "MATCH" : "NO MATCH") . "\n";
echo "3. where('email', 'like', 'super%'): " . (App\Models\User::where('email', 'like', 'super%')->exists() ? "MATCH" : "NO MATCH") . "\n";
echo "4. where('email', 'like', 'SUPER%'): " . (App\Models\User::where('email', 'like', 'SUPER%')->exists() ? "MATCH" : "NO MATCH") . "\n";
echo "5. where('email', 'ilike', 'SUPER%'): " . (App\Models\User::where('email', 'ilike', 'SUPER%')->exists() ? "MATCH" : "NO MATCH") . "\n";
