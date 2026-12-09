<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$deleted = \App\Models\Customer::where('customer_code', 'like', 'FMP-00%')->delete();
echo "Deleted $deleted dummy straight-line customers.\n";
$remaining = \App\Models\Customer::count();
$withCoords = \App\Models\Customer::whereNotNull('latitude')->where('latitude', '<>', 0)->count();
echo "Remaining customers: $remaining (With coords: $withCoords)\n";
