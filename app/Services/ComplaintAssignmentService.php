<?php

namespace App\Services;

use App\Enums\ComplaintStatus;
use App\Models\Complaint;
use App\Models\ComplaintAssignment;
use App\Models\DailyAttendance;
use App\Models\Team;
use App\Models\User;
use Carbon\Carbon;

class ComplaintAssignmentService
{
    public function __construct(
        protected TeamDispatchService $dispatchService
    ) {}

    /**
     * Admin: Wajib otomatis Round Robin antar Tim melalui TeamDispatchService.
     */
    public function assignAsAdmin(Complaint $complaint, ?string $notes, User $actor): ComplaintAssignment
    {
        $result = $this->dispatchService->assign($complaint, 'complaint', [
            'reason' => $notes ?? 'Penugasan otomatis round-robin',
            'actor_id' => $actor->id,
        ]);

        if (! $result['assigned']) {
            throw new \DomainException($result['message'] ?? 'Tidak ada tim siap untuk menerima tiket pengaduan.');
        }

        return ComplaintAssignment::where('complaint_id', $complaint->id)
            ->latest('assigned_at')
            ->firstOrFail();
    }

    /**
     * Superadmin: Fleksibel - manual pilih Tim ATAU Round Robin antar Tim melalui TeamDispatchService.
     */
    public function assignAsSuperadmin(
        Complaint $complaint,
        ?string $teamName,
        ?int $technicianId,
        ?string $notes,
        User $actor
    ): ComplaintAssignment {
        if (! empty($teamName) || ! empty($technicianId)) {
            $team = null;
            if (! empty($teamName)) {
                $team = is_numeric($teamName)
                    ? (Team::find($teamName) ?? Team::where('name', $teamName)->first())
                    : Team::where('name', $teamName)->first();
            } elseif (! empty($technicianId)) {
                $tech = User::role('Teknisi')->find($technicianId);
                if ($tech) {
                    $team = $tech->currentTeam ?? Team::where('name', $tech->team)->first();
                }
            }

            if (! $team) {
                throw new \DomainException('Tim yang dipilih tidak valid atau tidak ditemukan.');
            }

            $this->dispatchService->assignManual(
                $complaint,
                'complaint',
                $team,
                $notes ?? 'Penugasan manual Superadmin',
                $actor->id
            );

            return ComplaintAssignment::where('complaint_id', $complaint->id)
                ->latest('assigned_at')
                ->firstOrFail();
        }

        return $this->assignAsAdmin($complaint, $notes, $actor);
    }

    /**
     * Daftar Tim Teknisi yang tersedia untuk form penugasan (Superadmin modal).
     */
    public function getAvailableTeams(?string $area = null): array
    {
        $today = Carbon::today()->toDateString();
        $teams = Team::where('is_active', true)->orderBy('order_index')->with('activeUsers')->get();

        $readiness = app(TeamReadinessService::class);

        $effectiveMembers = $teams->mapWithKeys(fn ($team) => [$team->id => $readiness->getEffectiveMemberUserIds($team)]);
        $allMemberIds = $effectiveMembers->flatten()->unique()->values()->toArray();
        $todayAttendances = DailyAttendance::whereIn('user_id', $allMemberIds)
            ->whereDate('work_date', $today)
            ->get()
            ->keyBy('user_id');

        $result = [];
        foreach ($teams as $team) {
            $members = User::whereIn('id', $effectiveMembers->get($team->id, []))->get();

            $activeCount = Complaint::where('assigned_team_id', $team->id)
                ->whereIn('status', [ComplaintStatus::ASSIGNED->value, ComplaintStatus::IN_PROGRESS->value])
                ->count();

            $technicians = $members->map(function ($m) use ($todayAttendances) {
                $att = $todayAttendances->get($m->id);
                $hasCheckedIn = $att && $att->status === 'hadir' && ! empty($att->check_in_at) && empty($att->check_out_at);
                $checkInTime = $att?->check_in_at ? Carbon::parse($att->check_in_at)->timezone('Asia/Jakarta')->format('H:i').' WIB' : null;
                $attStatus = 'belum_absen';
                if ($att) {
                    if (! empty($att->check_out_at)) {
                        $attStatus = 'sudah_pulang';
                    } elseif ($att->status === 'hadir' && ! empty($att->check_in_at)) {
                        $attStatus = 'hadir';
                    } elseif ($att->status === 'izin') {
                        $attStatus = 'izin';
                    } elseif ($att->status === 'sakit') {
                        $attStatus = 'sakit';
                    }
                }

                return [
                    'id' => $m->id,
                    'name' => $m->name,
                    'phone' => $m->phone,
                    'has_checked_in' => (bool) $hasCheckedIn,
                    'check_in_time' => $checkInTime,
                    'attendance_status' => $attStatus,
                ];
            })->values()->all();

            $attendedCount = collect($technicians)->where('has_checked_in', true)->count();
            $totalCount = count($technicians);
            $isAttendedToday = $attendedCount > 0;

            $result[] = [
                'id' => $team->id,
                'name' => $team->name,
                'order_index' => $team->order_index ?? 0,
                'member_count' => $totalCount,
                'total_members_count' => $totalCount,
                'attended_members_count' => $attendedCount,
                'is_attended_today' => $isAttendedToday,
                'attendance_summary' => $isAttendedToday
                    ? "{$attendedCount}/{$totalCount} personil hadir"
                    : "0/{$totalCount} personil (Belum Absen)",
                'active_tickets_count' => $activeCount,
                'technicians' => $technicians,
                'is_available' => $isAttendedToday && $members->isNotEmpty(),
            ];
        }

        return $result;
    }
}
