<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$cookieVal = urldecode('eyJpdiI6ImpoUzF3cGg3dDMyRnB1eEcxUnUvdlE9PSIsInZhbHVlIjoiejhZcGQ0a21iQVJ4dUtWaHpaL2F4akFLWmJFTk1JdzVkVUpiaVN4Y21mT2E4TWdLS3VJV2lnS3JjdUJjdHFNMUhraTUrc2VrQ2tMZFUzc0lTVmF2TVlBY2grTCtHamhmQ1RFakkrS0ZpdzdMNDZXRmsxQ2hZakR4YTNyRUErWThGMVJFOC9qbHh6Z0sxT1V0UmFyUlNwdElnQjdNUC8ycVhpdVNJb29NV3JKcHdmSy9DNU10YmNMcmNmU2g2dXREQWJESC9VNzdLZzJ0bGIwTVI1SHJVSi94TlZ4SUNEU2ZqbjZZK29aQ0FGdz0iLCJtYWMiOiI5MTI3NjZmZWYwNjU3ZGQ2ODgzZjY2NTk5OGY4MjBlYzFjYWFmM2RhZTJhNDI1ODk2ODE0MmYxYzlhODdmNGQ5IiwidGFnIjoiIn0%3D');

try {
    $decrypted = Illuminate\Support\Facades\Crypt::decrypt($cookieVal, false);
    echo "Decrypted cookie:\n";
    var_dump($decrypted);

    $recaller = new Illuminate\Auth\Recaller($decrypted);
    echo "Recaller ID: " . $recaller->id() . "\n";
    echo "Recaller token: " . $recaller->token() . "\n";
    echo "Recaller hash: " . $recaller->hash() . "\n";

    $user = Illuminate\Support\Facades\Auth::guard('web')->getProvider()->retrieveByToken($recaller->id(), $recaller->token());
    echo "User found: " . ($user ? $user->email . ' (id: ' . $user->id . ')' : 'NULL') . "\n";
} catch (\Throwable $e) {
    echo "Error: " . $e->getMessage() . "\n";
    echo $e->getTraceAsString() . "\n";
}
