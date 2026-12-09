<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$session = Illuminate\Support\Facades\DB::table('sessions')
    ->where('id', 'gKy8qft3LgbHjJKwwW7dmf6TPksuCaIeuE6x276H')
    ->first();

if (!$session) {
    echo "Session not found by ID. Showing latest 5 sessions:\n";
    $latest = Illuminate\Support\Facades\DB::table('sessions')
        ->orderByDesc('last_activity')
        ->limit(5)
        ->get();
    foreach ($latest as $s) {
        echo "ID: " . $s->id . ", user_id: " . $s->user_id . ", ip: " . $s->ip_address . ", last_activity: " . date('Y-m-d H:i:s', $s->last_activity) . "\n";
    }
} else {
    echo "Found session: ID: " . $session->id . ", user_id: " . $session->user_id . ", payload length: " . strlen($session->payload) . "\n";
    $payload = base64_decode($session->payload);
    $unserialized = @unserialize($payload);
    echo "Unserialized payload:\n";
    print_r($unserialized);
}
