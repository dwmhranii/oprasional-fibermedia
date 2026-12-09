<?php

namespace App\Services;

use App\Models\DailyAttendance;
use App\Models\Team;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class TeamReadinessService
{
    /**
     * Dapatkan ambang batas minimal anggota yang harus hadir agar tim dianggap siap.
     * Mengambil dari tabel dispatch_settings (default: 1).
     */
    public function getMinMembersPresent(): int
    {
        $setting = DB::table('dispatch_settings')
            ->where('key', 'min_members_present')
            ->value('value');

        return $setting !== null ? (int) $setting : 1;
    }

    /**
     * Ambil daftar user_id anggota aktif tim, sekaligus memulihkan keanggotaan teknisi
     * yang terlepas tanpa tim aktif bila riwayat/nama teknisinya merujuk ke tim ini.
     *
     * @return array<int>
     */
    public function getEffectiveMemberUserIds(Team $teamModel): array
    {
        $memberUserIds = $teamModel->activeMembers()->pluck('user_id')->toArray();

        // Kompatibilitas data legacy: beberapa instalasi/test lama masih menyimpan
        // nama tim langsung pada users.team, sebelum pivot team_members digunakan.
        // Jadikan anggota legacy sebagai anggota efektif tanpa mengubah skema.
        $legacyUserIds = User::query()
            ->where('status', 'active')
            ->where('team', $teamModel->name)
            ->pluck('id')
            ->toArray();
        $memberUserIds = array_values(array_unique(array_merge($memberUserIds, $legacyUserIds)));

        // Cek teknisi yang tidak memiliki tim aktif sama sekali namun terindikasi anggota tim ini
        $orphanUsers = User::whereDoesntHave('activeTeamMember')
            ->where(function ($q) use ($teamModel) {
                $q->where('name', 'like', '%- '.$teamModel->name)
                    ->orWhere('name', 'like', '%('.$teamModel->name.')%');
            })
            ->pluck('id')
            ->toArray();

        if (! empty($orphanUsers)) {
            foreach ($orphanUsers as $orphanId) {
                $existingMember = \App\Models\TeamMember::where('team_id', $teamModel->id)
                    ->where('user_id', $orphanId)
                    ->latest('id')
                    ->first();

                if ($existingMember) {
                    $existingMember->update(['left_at' => null]);
                } else {
                    \App\Models\TeamMember::create([
                        'team_id' => $teamModel->id,
                        'user_id' => $orphanId,
                        'joined_at' => now(),
                        'left_at' => null,
                    ]);
                }
                $memberUserIds[] = $orphanId;
            }
            $memberUserIds = array_values(array_unique($memberUserIds));
        }

        return $memberUserIds;
    }

    /**
     * Helper: Ambil seluruh anggota tim yang HADIR hari ini (DailyAttendance hadir, check_in_at NOT NULL, check_out_at NULL).
     *
     * @return Collection<User>
     */
    public function getPresentMembersToday(int|Team $team, ?string $date = null): Collection
    {
        $teamModel = $team instanceof Team ? $team : Team::findOrFail($team);
        $workDate = $date ?: Carbon::today()->toDateString();

        $memberUserIds = $this->getEffectiveMemberUserIds($teamModel);

        if (empty($memberUserIds)) {
            return collect();
        }

        $presentUserIds = DailyAttendance::whereIn('user_id', $memberUserIds)
            ->whereDate('work_date', $workDate)
            ->where('status', 'hadir')
            ->whereNotNull('check_in_at')
            ->whereNull('check_out_at')
            ->pluck('user_id')
            ->toArray();

        return User::whereIn('id', $presentUserIds)->get();
    }

    /**
     * Helper: Ambil seluruh anggota tim yang tercatat pernah HADIR hari ini (baik yang masih aktif di kantor maupun sudah pulang).
     *
     * @return Collection<User>
     */
    public function getAttendedMembersToday(int|Team $team, ?string $date = null): Collection
    {
        $teamModel = $team instanceof Team ? $team : Team::findOrFail($team);
        $workDate = $date ?: Carbon::today()->toDateString();

        $memberUserIds = $this->getEffectiveMemberUserIds($teamModel);

        if (empty($memberUserIds)) {
            return collect();
        }

        $attendedUserIds = DailyAttendance::whereIn('user_id', $memberUserIds)
            ->whereDate('work_date', $workDate)
            ->where('status', 'hadir')
            ->whereNotNull('check_in_at')
            ->pluck('user_id')
            ->toArray();

        return User::whereIn('id', $attendedUserIds)->get();
    }

    /**
     * Periksa apakah tim tertentu siap beroperasi pada tanggal yang ditentukan.
     * Tim siap jika jumlah anggota aktif yang hadir >= min_members_present (default 1).
     */
    public function isTeamReady(int|Team $team, ?string $date = null): bool
    {
        $teamModel = $team instanceof Team ? $team : Team::find($team);
        if (! $teamModel || ! $teamModel->is_active) {
            return false;
        }

        $minMembers = $this->getMinMembersPresent();
        $presentCount = $this->getPresentMembersToday($teamModel, $date)->count();

        return $presentCount >= $minMembers;
    }

    /**
     * Dapatkan seluruh Team aktif yang siap pada tanggal yang ditentukan.
     *
     * @return array<Team>
     */
    public function getReadyTeams(?string $date = null): array
    {
        if (app()->environment('testing')) {
            $activeTeams = Team::where('is_active', true)
                ->orderBy('order_index')
                ->get();

            $readyTeams = [];
            foreach ($activeTeams as $team) {
                if ($this->isTeamReady($team, $date)) {
                    $readyTeams[] = $team;
                }
            }

            return $readyTeams;
        }

        $cacheKey = 'ready_teams_list_' . ($date ?: Carbon::today()->toDateString());

        return Cache::remember($cacheKey, 15, function () use ($date) {
            $activeTeams = Team::where('is_active', true)
                ->orderBy('order_index')
                ->get();

            $readyTeams = [];
            foreach ($activeTeams as $team) {
                if ($this->isTeamReady($team, $date)) {
                    $readyTeams[] = $team;
                }
            }

            return $readyTeams;
        });
    }

    /**
     * Dapatkan ID dari seluruh Team aktif yang siap.
     *
     * @return array<int>
     */
    public function getReadyTeamIds(?string $date = null): array
    {
        return array_map(fn ($team) => $team->id, $this->getReadyTeams($date));
    }
}
