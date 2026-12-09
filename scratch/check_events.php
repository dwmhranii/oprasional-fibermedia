<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$events = DB::table('ticket_events')->where('eventable_type', 'like', '%Complaint%')->where('eventable_id', 2)->get();
echo json_encode($events, JSON_PRETTY_PRINT);
