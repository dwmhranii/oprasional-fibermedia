<?php

require __DIR__ . '/../vendor/autoload.php';
$app = require_once __DIR__ . '/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$qa = App\Models\User::where('email', 'qa@example.com')->first();
if ($qa) {
    DB::table('devices')
        ->where('user_id', $qa->id)
        ->where('device_uuid', 'DEV-JD4VJ45D-MWUSRCZN')
        ->update(['revoked_at' => null, 'updated_at' => now()]);

    $deleted = DB::table('devices')
        ->where('user_id', $qa->id)
        ->whereNotIn('device_uuid', ['DEV-BIS8H8QF-MWB7N0FK', 'DEV-JD4VJ45D-MWUSRCZN', 'DEV-H68095DG-MWUT09I4'])
        ->delete();

    echo "Restored DEV-JD4VJ45D-MWUSRCZN; deleted $deleted synthetic devices.\n";
    echo json_encode(DB::table('devices')->where('user_id', $qa->id)->get(['id', 'device_uuid', 'approved_at', 'revoked_at'])->toArray(), JSON_PRETTY_PRINT) . "\n";
}
