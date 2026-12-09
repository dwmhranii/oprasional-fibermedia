<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$dummyCodes = [];
for ($i = 1; $i <= 20; $i++) {
    $dummyCodes[] = sprintf('FMP-%04d', $i);
}

$dummies = \App\Models\Customer::whereIn('customer_code', $dummyCodes)->get();
echo "Found " . $dummies->count() . " dummy customers.\n";
foreach ($dummies as $d) {
    $complaints = \App\Models\Complaint::where('customer_id', $d->id)->count();
    $subs = \App\Models\Submission::where('customer_id', $d->id)->count();
    echo "ID: {$d->id} | Code: {$d->customer_code} | Name: {$d->name} | Complaints: $complaints | Subs: $subs\n";
}
