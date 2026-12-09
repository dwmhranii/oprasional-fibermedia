<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$m = \App\Models\Media::find(39);
echo "Media 39:\n";
print_r($m->toArray());
echo "Path: {$m->path}\n";
echo "app/ path exists: " . (file_exists(storage_path('app/' . $m->path)) ? 'YES' : 'NO') . "\n";
echo "app/private/ path exists: " . (file_exists(storage_path('app/private/' . $m->path)) ? 'YES' : 'NO') . "\n";
echo "app/public/ path exists: " . (file_exists(storage_path('app/public/' . $m->path)) ? 'YES' : 'NO') . "\n";
echo "Storage::disk('local')->exists: " . (\Illuminate\Support\Facades\Storage::disk('local')->exists($m->path) ? 'YES' : 'NO') . "\n";
echo "Storage::disk('public')->exists: " . (\Illuminate\Support\Facades\Storage::disk('public')->exists($m->path) ? 'YES' : 'NO') . "\n";
echo "Generated URL: " . $m->url . "\n";
