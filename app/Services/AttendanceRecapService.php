<?php

namespace App\Services;

use App\Models\DailyAttendance;
use App\Models\Holiday;
use App\Models\Team;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Support\Collection;

class AttendanceRecapService
{
    /**
     * Dapatkan rekap bulanan absensi per orang dan per tim (PRD v1.3 Matriks 10 Kolom).
     * Query ini dipakai bersama oleh Rekap Absensi admin dan modul KPI kehadiran.
     *
     * @return array{
     *     month: string,
     *     total_days: int,
     *     effective_work_days: int,
     *     people: array,
     *     teams: array,
     *     raw_records: Collection
     * }
     */
    public function getMonthlyRecap(string $yearMonth, ?int $teamId = null, ?int $userId = null): array
    {
        $startOfMonth = Carbon::parse($yearMonth.'-01')->startOfMonth();
        $endOfMonth = $startOfMonth->copy()->endOfMonth();

        // Batasi sampai hari ini jika bulan berjalan
        $periodEnd = $endOfMonth->isFuture() ? Carbon::today() : $endOfMonth;
        $totalDays = $startOfMonth->diffInDays($periodEnd) + 1;

        // Ambil daftar tanggal merah libur nasional pada rentang bulan tersebut
        $holidaysInMonth = Holiday::whereBetween('holiday_date', [
            $startOfMonth->toDateString(),
            $endOfMonth->toDateString(),
        ])->pluck('holiday_date')->map(fn ($d) => Carbon::parse($d)->toDateString())->flip()->all();

        // Hitung total Hari Kerja Efektif (Senin–Sabtu dikurangi tanggal merah)
        $effectiveWorkDays = 0;
        $period = CarbonPeriod::create($startOfMonth, $periodEnd);
        foreach ($period as $day) {
            $dateStr = $day->toDateString();
            if ($day->isSunday() || isset($holidaysInMonth[$dateStr])) {
                continue; // Minggu & libur nasional tidak dihitung
            }
            $effectiveWorkDays++;
        }

        // Query pengguna yang aktif
        $userQuery = User::with(['teams' => function ($q) {
            $q->whereNull('team_members.left_at');
        }, 'roles']);

        if ($userId) {
            $userQuery->where('id', $userId);
        }

        if ($teamId) {
            $userQuery->whereHas('teams', function ($q) use ($teamId) {
                $q->where('teams.id', $teamId)->whereNull('team_members.left_at');
            });
        }

        $users = $userQuery->orderBy('name')->get();

        // Ambil data absensi harian pada rentang bulan tersebut
        $attendanceQuery = DailyAttendance::whereBetween('work_date', [
            $startOfMonth->toDateString(),
            $endOfMonth->toDateString(),
        ]);

        if ($userId) {
            $attendanceQuery->where('user_id', $userId);
        }

        $attendances = $attendanceQuery->get();
        $groupedByUser = $attendances->groupBy('user_id');

        $peopleStats = [];
        foreach ($users as $user) {
            $userAttendances = $groupedByUser->get($user->id, collect());

            $onTimeCount = 0;
            $lateDaysCount = 0;
            $lateMinutesTotal = 0;
            $manualCount = 0;
            $izinCount = 0;
            $sakitCount = 0;
            $cutiCount = 0;
            $recordedAlpaCount = 0;

            foreach ($userAttendances as $att) {
                if ($att->is_manual) {
                    $manualCount++;
                }

                $status = (string) $att->status;
                if ($status === 'hadir' || $status === 'field_checkin') {
                    $lateMins = (int) ($att->late_minutes ?? 0);
                    if ($lateMins > 0) {
                        $lateDaysCount++;
                        $lateMinutesTotal += $lateMins;
                    } elseif ($att->check_in_at && $att->check_in_at->format('H:i:s') > '08:00:00') {
                        $diff = (int) round($att->check_in_at->diffInMinutes($att->check_in_at->copy()->setTime(8, 0, 0)));
                        $lateDaysCount++;
                        $lateMinutesTotal += $diff;
                    } else {
                        $onTimeCount++;
                    }
                } elseif ($status === 'sakit') {
                    $sakitCount++;
                } elseif ($status === 'izin') {
                    $izinCount++;
                } elseif ($status === 'cuti') {
                    $cutiCount++;
                } elseif ($status === 'alpa') {
                    $recordedAlpaCount++;
                }
            }

            // Sisa hari kerja efektif hingga hari ini yang tidak ada catatan absensi dianggap alpa
            $recordedDates = $userAttendances->pluck('work_date')->map(fn ($d) => Carbon::parse($d)->toDateString())->all();
            $unrecordedPastDays = 0;

            foreach ($period as $day) {
                $dateStr = $day->toDateString();
                if ($day->isSunday() || isset($holidaysInMonth[$dateStr])) {
                    continue; // Minggu & libur nasional
                }
                if (! in_array($dateStr, $recordedDates)) {
                    $unrecordedPastDays++;
                }
            }

            $effectiveAlpa = $recordedAlpaCount + $unrecordedPastDays;
            $totalPresent = $onTimeCount + $lateDaysCount;

            // Rumus Disiplin Kerja yang disepakati: (Hadir Tepat Waktu + Terlambat) / Hari Kerja Efektif * 100%
            $attendanceRate = $effectiveWorkDays > 0
                ? round(($totalPresent / $effectiveWorkDays) * 100, 1)
                : 100.0;

            $primaryTeam = $user->teams->first();
            $roleName = $user->getRoleNames()->first() ?? 'Staf';

            $peopleStats[] = [
                'user_id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $roleName,
                'team_id' => $primaryTeam?->id,
                'team_name' => $primaryTeam?->name ?? 'Tanpa Tim',
                'effective_work_days' => $effectiveWorkDays,
                'on_time_count' => $onTimeCount,
                'late_days_count' => $lateDaysCount,
                'late_minutes_total' => $lateMinutesTotal,
                'manual_count' => $manualCount,
                'sakit' => $sakitCount,
                'izin' => $izinCount,
                'cuti' => $cutiCount,
                'alpa' => $effectiveAlpa,
                'hadir' => $totalPresent,
                'work_days' => $effectiveWorkDays,
                'attendance_rate' => $attendanceRate,
            ];
        }

        // Rekap per tim
        $teamQuery = Team::where('is_active', true)->with(['activeUsers']);
        if ($teamId) {
            $teamQuery->where('id', $teamId);
        }
        $teams = $teamQuery->orderBy('order_index')->get();

        $teamStats = [];
        foreach ($teams as $team) {
            $memberIds = $team->activeUsers->pluck('id')->all();
            $teamMembersStats = array_filter($peopleStats, fn ($p) => in_array($p['user_id'], $memberIds));

            $totalHadir = array_sum(array_column($teamMembersStats, 'hadir'));
            $totalWorkDays = array_sum(array_column($teamMembersStats, 'effective_work_days'));
            $avgRate = $totalWorkDays > 0 ? round(($totalHadir / $totalWorkDays) * 100, 1) : 0;

            $teamStats[] = [
                'team_id' => $team->id,
                'team_name' => $team->name,
                'total_members' => count($memberIds),
                'total_hadir' => $totalHadir,
                'total_work_days' => $totalWorkDays,
                'attendance_rate' => $avgRate,
                'members' => array_values($teamMembersStats),
            ];
        }

        return [
            'month' => $yearMonth,
            'total_days' => $totalDays,
            'effective_work_days' => $effectiveWorkDays,
            'people' => $peopleStats,
            'teams' => $teamStats,
            'raw_records' => $attendances,
        ];
    }
}
