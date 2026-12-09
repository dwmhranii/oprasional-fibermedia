<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$latest = \App\Models\Customer::orderBy('id', 'desc')->take(5)->get(['id', 'customer_code', 'name', 'latitude', 'longitude']);
foreach ($latest as $c) {
    echo "ID: {$c->id} | Code: {$c->customer_code} | Name: {$c->name} | Lat: {$c->latitude} | Lng: {$c->longitude}\n";
}
