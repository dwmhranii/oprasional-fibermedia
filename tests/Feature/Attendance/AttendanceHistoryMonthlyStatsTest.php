<?php

namespace Tests\Feature\Attendance;

use App\Models\DailyAttendance;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AttendanceHistoryMonthlyStatsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->artisan('db:seed', ['--class' => 'RolesAndPermissionsSeeder']);
    }

    public function test_user_can_view_monthly_attendance_history_with_exact_stats(): void
    {
        $user = User::factory()->create([
            'email' => 'teknisi.history@test.com',
            'status' => 'active',
        ]);
        $user->assignRole('Teknisi');

        $month = '2026-11';

        // 1. Hadir Tepat Waktu (late_minutes = 0)
        DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => '2026-11-02',
            'status' => 'hadir',
            'track' => 'office',
            'late_minutes' => 0,
            'check_in_at' => Carbon::parse('2026-11-02 07:55:00'),
            'check_out_at' => Carbon::parse('2026-11-02 17:05:00'),
        ]);

        // 2. Hadir Terlambat (late_minutes = 25)
        DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => '2026-11-03',
            'status' => 'hadir',
            'track' => 'office',
            'late_minutes' => 25,
            'check_in_at' => Carbon::parse('2026-11-03 08:25:00'),
            'check_out_at' => Carbon::parse('2026-11-03 17:00:00'),
        ]);

        // 3. Izin (tidak hadir)
        DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => '2026-11-04',
            'status' => 'izin',
            'track' => 'office',
            'note' => 'Keperluan keluarga mendesak',
        ]);

        // 4. Hadir bulan sebelumnya (Oktober, tidak boleh masuk hitungan November)
        DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => '2026-10-30',
            'status' => 'hadir',
            'track' => 'office',
            'late_minutes' => 0,
            'check_in_at' => Carbon::parse('2026-10-30 07:50:00'),
        ]);

        Sanctum::actingAs($user);

        $response = $this->getJson('/api/attendance/history?month='.$month);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'month' => '2026-11',
                'stats' => [
                    'hadir' => 2,
                    'tepat' => 1,
                    'terlambat' => 1,
                    'total' => 3,
                ],
            ]);

        $this->assertCount(3, $response->json('data'));
    }

    public function test_manager_can_inspect_another_employee_attendance_history(): void
    {
        $admin = User::factory()->create([
            'email' => 'admin.manager@test.com',
            'status' => 'active',
        ]);
        $admin->assignRole('Superadmin');

        $employee = User::factory()->create([
            'name' => 'Budi Santoso',
            'email' => 'budi.santoso@test.com',
            'status' => 'active',
        ]);
        $employee->assignRole('Teknisi');

        DailyAttendance::create([
            'user_id' => $employee->id,
            'work_date' => '2026-11-10',
            'status' => 'hadir',
            'track' => 'field',
            'late_minutes' => 0,
            'check_in_at' => Carbon::parse('2026-11-10 07:45:00'),
        ]);

        Sanctum::actingAs($admin);

        $response = $this->getJson('/api/attendance/history?month=2026-11&user_id='.$employee->id);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'month' => '2026-11',
                'stats' => [
                    'hadir' => 1,
                    'tepat' => 1,
                    'terlambat' => 0,
                    'total' => 1,
                ],
            ]);

        $this->assertEquals($employee->id, $response->json('data.0.user_id'));
    }
}
