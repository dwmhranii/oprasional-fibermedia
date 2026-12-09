<?php
require 'd:/Project/FIbermedia Project/Fibermedia-Ops/vendor/autoload.php';
$app = require 'd:/Project/FIbermedia Project/Fibermedia-Ops/bootstrap/app.php';
$kernel = $app->make('Illuminate\Contracts\Console\Kernel');
$kernel->bootstrap();

$constraints = \Illuminate\Support\Facades\DB::select("
    SELECT conname, pg_get_constraintdef(c.oid) as def
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE conrelid = 'tasks'::regclass;
");
foreach ($constraints as $con) {
    if (str_contains($con->conname, 'status')) {
        echo "Constraint: {$con->conname} => {$con->def}\n";
    }
}
