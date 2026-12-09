<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$customers = \App\Models\Customer::select('id', 'name', 'latitude', 'longitude', 'address')->take(15)->get();
echo "Total customers sampled: " . $customers->count() . "\n";
foreach ($customers as $c) {
    echo "ID: {$c->id} | Name: {$c->name} | Lat: {$c->latitude} | Lng: {$c->longitude} | Addr: {$c->address}\n";
}
