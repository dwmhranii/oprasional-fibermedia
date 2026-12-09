<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$total = \App\Models\Customer::count();
$withCoords = \App\Models\Customer::whereNotNull('latitude')
    ->where('latitude', '<>', 0)
    ->whereNotNull('longitude')
    ->where('longitude', '<>', 0)
    ->count();

echo "Total customers: $total\n";
echo "Customers with valid coords: $withCoords\n";

$first20 = \App\Models\Customer::orderBy('id', 'asc')->take(20)->get(['id', 'customer_code', 'name', 'latitude', 'longitude']);
foreach ($first20 as $c) {
    echo "ID: {$c->id} | Code: {$c->customer_code} | Name: {$c->name} | Lat: {$c->latitude} | Lng: {$c->longitude}\n";
}
