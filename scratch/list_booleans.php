<?php
require_once __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$cols = DB::select("SELECT table_name, column_name FROM information_schema.columns WHERE data_type = 'boolean' AND table_schema = 'public' ORDER BY table_name, column_name");
foreach ($cols as $c) {
    echo "{$c->table_name}.{$c->column_name}\n";
}
