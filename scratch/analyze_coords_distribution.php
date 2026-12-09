<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$custs = \App\Models\Customer::whereNotNull('latitude')
    ->where('latitude', '<>', 0)
    ->whereNotNull('longitude')
    ->where('longitude', '<>', 0)
    ->where('customer_code', 'not like', 'FMP-00%')
    ->get(['id', 'customer_code', 'name', 'latitude', 'longitude', 'address']);

echo "Total real customers with valid coords: " . $custs->count() . "\n";

$minLat = $custs->min('latitude');
$maxLat = $custs->max('latitude');
$minLng = $custs->min('longitude');
$maxLng = $custs->max('longitude');

echo "Bounding Box:\n";
echo "Lat: $minLat to $maxLat\n";
echo "Lng: $minLng to $maxLng\n";

// Check any outliers (e.g. outside Java / wrong coords)
$outliers = $custs->filter(function($c) {
    return $c->latitude > -7.0 || $c->latitude < -9.0 || $c->longitude < 111.5 || $c->longitude > 113.5;
});

echo "Outliers (outside East Java): " . $outliers->count() . "\n";
foreach ($outliers as $o) {
    echo "Outlier ID: {$o->id} | Name: {$o->name} | Lat: {$o->latitude} | Lng: {$o->longitude} | Addr: {$o->address}\n";
}
