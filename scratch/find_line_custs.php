<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$lineCusts = \App\Models\Customer::where('latitude', '<=', -8.09)
    ->where('latitude', '>=', -8.12)
    ->where('longitude', '>=', 112.63)
    ->where('longitude', '<=', 112.66)
    ->get(['id', 'customer_code', 'name', 'latitude', 'longitude', 'created_at']);

echo "Matching customers: " . $lineCusts->count() . "\n";
foreach ($lineCusts as $c) {
    echo "ID: {$c->id} | Code: {$c->customer_code} | Name: {$c->name} | Lat: {$c->latitude} | Lng: {$c->longitude} | Created: {$c->created_at}\n";
}
