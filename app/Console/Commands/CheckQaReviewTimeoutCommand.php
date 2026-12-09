<?php

namespace App\Console\Commands;

use App\Models\Complaint;
use App\Models\Task;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class CheckQaReviewTimeoutCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'qa:check-timeout';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Periksa tiket dengan batas waktu validasi QA (15 menit) yang terlampaui dan alihkan ke Admin tanpa approval PIC';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $now = now();
        $expiredCount = 0;

        // 1. Cek Tasks (PSB)
        $tasks = Task::whereNotNull('qa_deadline_at')
            ->where('qa_deadline_at', '<=', $now)
            ->where('qa_bypassed_timeout', false)
            ->whereNotIn('review_status', ['approved'])
            ->whereNotIn('status', ['completed', 'failed'])
            ->get();

        foreach ($tasks as $task) {
            $task->qa_bypassed_timeout = true;
            $task->review_status = 'expired_to_admin';
            $task->save();

            DB::table('ticket_events')->insert([
                'eventable_type' => Task::class,
                'eventable_id' => $task->id,
                'actor_id' => null,
                'event' => 'qa_timeout_expired',
                'from_status' => (string) ($task->status instanceof \BackedEnum ? $task->status->value : $task->status),
                'to_status' => (string) ($task->status instanceof \BackedEnum ? $task->status->value : $task->status),
                'payload' => json_encode([
                    'message' => 'Batas waktu validasi QA/PIC (15 menit) telah habis. Akses pengecekan ditutup dan dialihkan ke Admin tanpa approval PIC.',
                    'qa_deadline_at' => $task->qa_deadline_at?->toIso8601String(),
                ]),
                'occurred_at' => $now,
            ]);

            $expiredCount++;
        }

        // 2. Cek Complaints (Gangguan)
        $complaints = Complaint::whereNotNull('qa_deadline_at')
            ->where('qa_deadline_at', '<=', $now)
            ->where('qa_bypassed_timeout', false)
            ->whereNotIn('review_status', ['approved'])
            ->whereNotIn('status', ['closed', 'canceled', 'cancelled'])
            ->where(function ($q) {
                $q->where('status', '!=', 'resolved')
                    ->orWhere(function ($sub) {
                        $sub->whereNull('verified_at')->whereNull('resolved_at');
                    });
            })
            ->get();

        foreach ($complaints as $complaint) {
            $complaint->qa_bypassed_timeout = true;
            $complaint->review_status = 'expired_to_admin';
            $complaint->save();

            DB::table('ticket_events')->insert([
                'eventable_type' => Complaint::class,
                'eventable_id' => $complaint->id,
                'actor_id' => null,
                'event' => 'qa_timeout_expired',
                'from_status' => (string) ($complaint->status instanceof \BackedEnum ? $complaint->status->value : $complaint->status),
                'to_status' => (string) ($complaint->status instanceof \BackedEnum ? $complaint->status->value : $complaint->status),
                'payload' => json_encode([
                    'message' => 'Batas waktu validasi QA/PIC (15 menit) telah habis. Akses pengecekan ditutup dan dialihkan ke Admin tanpa approval PIC.',
                    'qa_deadline_at' => $complaint->qa_deadline_at?->toIso8601String(),
                ]),
                'occurred_at' => $now,
            ]);

            $expiredCount++;
        }

        $this->info("Berhasil memproses {$expiredCount} tiket dengan batas waktu validasi QA kedaluwarsa.");

        return Command::SUCCESS;
    }
}
