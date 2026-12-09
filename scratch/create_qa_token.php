<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$user = \App\Models\User::where('email', 'qa@example.com')->orWhere('id', 14)->first();
$token = $user->createToken('qa_test_token')->plainTextToken;

$data = [
    'token' => $token,
    'user' => [
        'id' => $user->id,
        'name' => $user->name,
        'email' => $user->email,
        'role' => 'qa',
        'team_id' => $user->team_id,
        'team_name' => $user->team?->name,
    ]
];

file_put_contents('scratch/qa_user_token.json', json_encode($data, JSON_PRETTY_PRINT));
echo "Generated fresh token for user {$user->id} ({$user->name})\n";
