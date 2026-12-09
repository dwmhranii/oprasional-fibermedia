<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();
$c = App\Models\Complaint::where('ticket_number', 'COMP-20261122-0001')->first();
$ctrl = app(App\Http\Controllers\Api\DispatchController::class);
$req = Illuminate\Http\Request::create('/api/dispatch/tickets/complaint/' . $c->id . '/unified-detail', 'GET');
$req->setUserResolver(fn () => App\Models\User::first());
$res = $ctrl->unifiedDetail('complaint', $c->id)->toResponse($req);
$j = json_decode($res->getContent(), true);
echo json_encode([
    'ticket' => $j['data']['ticket'],
    'phase1' => $j['data']['phase1'],
    'attendances' => $j['data']['evidence']['attendances'],
    'media' => App\Models\Media::where('mediable_id', $c->id)->get(['id', 'kind', 'is_anomaly', 'anomaly_reasons'])->toArray(),
], JSON_PRETTY_PRINT) . PHP_EOL;
