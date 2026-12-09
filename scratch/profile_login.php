<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

foreach (['telescope_entries', 'telescope_entries_tags', 'sessions', 'cache', 'personal_access_tokens', 'devices', 'users'] as $tbl) {
    try {
        echo "$tbl: " . DB::table($tbl)->count() . "\n";
    } catch (Throwable $e) {
        echo "$tbl: ERR " . $e->getMessage() . "\n";
    }
}

DB::enableQueryLog();
$t0 = microtime(true);
$req = Illuminate\Http\Request::create('/api/login', 'POST', [
    'login' => 'qa',
    'password' => 'password',
    'device_uuid' => 'DEV-PROF-2',
    'client_type' => 'pwa',
]);
$req->headers->set('Accept', 'application/json');
$req->headers->set('X-Client-Type', 'pwa');
$kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
$resp = $kernel->handle($req);
echo "HTTP handle ms: " . round((microtime(true) - $t0) * 1000) . " (status=" . $resp->getStatusCode() . ")\n";
$queries = DB::getQueryLog();
echo "Total SQL queries: " . count($queries) . "\n";
usort($queries, fn($a, $b) => $b['time'] <=> $a['time']);
foreach (array_slice($queries, 0, 12) as $q) {
    echo sprintf("  %7.2f ms | %s\n", $q['time'], substr($q['query'], 0, 120));
}
