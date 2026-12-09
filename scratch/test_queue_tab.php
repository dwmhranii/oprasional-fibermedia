<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\Provisioning;

echo "--- TESTING queue_tab=installation ---" . PHP_EOL;
$qInst = Provisioning::query()->with('tasks');
$qInst->where(function ($q) {
    $q->whereHas('tasks', function ($taskQuery) {
        $taskQuery->whereNotIn('status', ['phase_1_submitted', 'completed', 'cancelled', 'dibatalkan'])
            ->where(function ($sub) {
                $sub->whereNull('review_status')
                    ->orWhere('review_status', 'none');
            })
            ->whereNull('qa_submitted_at');
    })->orWhereDoesntHave('tasks');
})->whereNotIn('status', [\App\Enums\ProvisioningStatus::COMPLETED, \App\Enums\ProvisioningStatus::FAILED]);

echo "Installation count: " . $qInst->count() . PHP_EOL;
foreach ($qInst->get() as $p) {
    echo "  Prov: " . $p->provisioning_number . PHP_EOL;
}

echo "--- TESTING queue_tab=qa_validation ---" . PHP_EOL;
$qQa = Provisioning::query()->with('tasks');
$qQa->whereHas('tasks', function ($taskQuery) {
    $taskQuery->where(function ($sub) {
        $sub->where('status', 'phase_1_submitted')
            ->orWhere('review_status', 'needs_review')
            ->orWhereNotNull('qa_submitted_at');
    })->whereNotIn('status', ['completed', 'cancelled', 'dibatalkan'])
      ->where(function ($sub) {
          $sub->whereNull('review_status')
              ->orWhere('review_status', '!=', 'approved');
      });
});

echo "QA count: " . $qQa->count() . PHP_EOL;
foreach ($qQa->get() as $p) {
    echo "  Prov: " . $p->provisioning_number . PHP_EOL;
    foreach ($p->tasks as $t) {
        echo "    Task status: " . ($t->status?->value ?? $t->status) . ", review_status: " . $t->review_status . ", qa_submitted_at: " . $t->qa_submitted_at . PHP_EOL;
    }
}
