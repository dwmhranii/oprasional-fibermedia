<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

echo "Testing Boolean Comparisons in PostgreSQL:\n";

try {
    $c = DB::table('odps')->where('is_active', 1)->count();
    echo "DB::table where('is_active', 1): SUCCESS (count: $c)\n";
} catch (\Throwable $e) {
    echo "DB::table where('is_active', 1): FAILED -> " . $e->getMessage() . "\n";
}

try {
    $c = DB::table('odps')->where('is_active', '1')->count();
    echo "DB::table where('is_active', '1'): SUCCESS (count: $c)\n";
} catch (\Throwable $e) {
    echo "DB::table where('is_active', '1'): FAILED -> " . $e->getMessage() . "\n";
}

try {
    $c = App\Models\Odp::where('is_active', 1)->count();
    echo "Model::where('is_active', 1): SUCCESS (count: $c)\n";
} catch (\Throwable $e) {
    echo "Model::where('is_active', 1): FAILED -> " . $e->getMessage() . "\n";
}

try {
    $c = DB::select("SELECT count(*) as count FROM odps WHERE is_active = 1");
    echo "Raw SQL `is_active = 1`: SUCCESS\n";
} catch (\Throwable $e) {
    echo "Raw SQL `is_active = 1`: FAILED -> " . $e->getMessage() . "\n";
}

try {
    $c = DB::select("SELECT count(*) as count FROM odps WHERE is_active = true");
    echo "Raw SQL `is_active = true`: SUCCESS (count: " . $c[0]->count . ")\n";
} catch (\Throwable $e) {
    echo "Raw SQL `is_active = true`: FAILED -> " . $e->getMessage() . "\n";
}
