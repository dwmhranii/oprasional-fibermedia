<?php

namespace Tests\Feature\Attendance;

use App\Models\DailyAttendance;
use App\Models\OfficeLocation;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Modules\Attendance\Services\AttendanceService;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ResetUnclosedAttendanceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    public function test_artisan_command_resets_unclosed_attendances_from_yesterday(): void
    {
        $yesterday = Carbon::yesterday()->toDateString();

        $user = User::factory()->create(['name' => 'Teknisi Test 1', 'status' => 'active']);
        $user->assignRole('Teknisi');

        $att = DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => $yesterday,
            'status' => 'hadir',
            'check_in_at' => Carbon::yesterday()->setTime(8, 30, 0),
            'check_out_at' => null,
            'note' => 'Hadir tepat waktu',
        ]);

        $this->assertNull($att->check_out_at);

        // Jalankan perintah artisan reset midnight
        $this->artisan('attendance:reset-unclosed')
            ->expectsOutputToContain('Berhasil mereset 1 data absensi yang lupa absen pulang')
            ->assertSuccessful();

        $att->refresh();

        $this->assertNotNull($att->check_out_at);
        $this->assertEquals('23:59:59', $att->check_out_at->format('H:i:s'));
        $this->assertEquals($yesterday, $att->check_out_at->toDateString());
        $this->assertStringContainsString('Auto-reset jam 12 malam', $att->note);
    }

    public function test_artisan_command_does_not_reset_attendances_from_today(): void
    {
        $today = Carbon::today()->toDateString();

        $user = User::factory()->create(['name' => 'Teknisi Test 2', 'status' => 'active']);
        $user->assignRole('Teknisi');

        $att = DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => $today,
            'status' => 'hadir',
            'check_in_at' => Carbon::today()->setTime(8, 30, 0),
            'check_out_at' => null,
        ]);

        $this->artisan('attendance:reset-unclosed')
            ->expectsOutputToContain('Berhasil mereset 0 data absensi yang lupa absen pulang')
            ->assertSuccessful();

        $att->refresh();
        $this->assertNull($att->check_out_at);
    }

    public function test_artisan_command_does_not_modify_already_checked_out_records(): void
    {
        $yesterday = Carbon::yesterday()->toDateString();

        $user = User::factory()->create(['name' => 'Teknisi Test 3', 'status' => 'active']);
        $user->assignRole('Teknisi');

        $originalCheckout = Carbon::yesterday()->setTime(17, 30, 0);

        $att = DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => $yesterday,
            'status' => 'hadir',
            'check_in_at' => Carbon::yesterday()->setTime(8, 30, 0),
            'check_out_at' => $originalCheckout,
            'note' => 'Pulang normal',
        ]);

        $this->artisan('attendance:reset-unclosed')->assertSuccessful();

        $att->refresh();
        $this->assertEquals($originalCheckout->toDateTimeString(), $att->check_out_at->toDateTimeString());
        $this->assertEquals('Pulang normal', $att->note);
    }

    public function test_today_api_proactively_resets_yesterday_unclosed_attendance(): void
    {
        $yesterday = Carbon::yesterday()->toDateString();

        $user = User::factory()->create(['name' => 'Teknisi Test 4', 'status' => 'active']);
        $user->assignRole('Teknisi');

        $yesterdayAtt = DailyAttendance::create([
            'user_id' => $user->id,
            'work_date' => $yesterday,
            'status' => 'hadir',
            'check_in_at' => Carbon::yesterday()->setTime(8, 30, 0),
            'check_out_at' => null,
        ]);

        Sanctum::actingAs($user);

        // Akses endpoint today
        $response = $this->getJson('/api/attendance/today');
        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        // Cek bahwa data kemarin langsung otomatis direset di jam 12 malam
        $yesterdayAtt->refresh();
        $this->assertNotNull($yesterdayAtt->check_out_at);
        $this->assertEquals('23:59:59', $yesterdayAtt->check_out_at->format('H:i:s'));

        // Dan data absensi hari ini masih null (siap absen masuk baru)
        $this->assertNull($response->json('data.attendance'));
    }
}
