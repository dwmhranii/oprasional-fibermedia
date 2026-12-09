<?php

namespace App\Console\Commands;

use App\Modules\Attendance\Services\AttendanceService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class ResetUnclosedAttendanceCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'attendance:reset-unclosed {--date= : Batas tanggal kerja untuk reset (default: hari ini)}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Reset dan tutup otomatis seluruh absensi yang lupa absen pulang pada jam 12 malam (00:00 WIB)';

    /**
     * Execute the console command.
     */
    public function handle(AttendanceService $attendanceService): int
    {
        $beforeDate = $this->option('date') ?: Carbon::today()->toDateString();

        $this->info("Menjalankan auto-reset absensi yang lupa absen pulang sebelum tanggal: {$beforeDate} (Jam 12 Malam)...");

        $count = $attendanceService->autoResetUnclosedAttendances(null, $beforeDate);

        $this->info("Berhasil mereset {$count} data absensi yang lupa absen pulang.");

        return Command::SUCCESS;
    }
}
