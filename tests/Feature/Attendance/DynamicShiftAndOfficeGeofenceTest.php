<?php

namespace Tests\Feature\Attendance;

use App\Models\DailyAttendance;
use App\Models\DispatchSetting;
use App\Models\OfficeLocation;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DynamicShiftAndOfficeGeofenceTest extends TestCase
{
    use RefreshDatabase;

    private string $tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        Storage::fake('private');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_when_shift_disabled_default_checkin_at_night_records_zero_late_minutes(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 27, 20, 34, 0, 'Asia/Jakarta'));

        $office = OfficeLocation::create([
            'name' => 'Kantor Pusat Bululawang',
            'latitude' => -8.1132,
            'longitude' => 112.6415,
            'radius_meters' => 50,
            'valid_wifi_ips' => [],
            'wifi_incident_active' => true,
            'is_active' => true,
        ]);

        $user = User::factory()->create();
        $user->assignRole('Teknisi');
        Sanctum::actingAs($user);

        $res = $this->postJson('/api/attendance/check-in', [
            'latitude' => -8.1132,
            'longitude' => 112.6415,
            'accuracy' => 10,
            'selfie_base64' => $this->tinyPngBase64,
        ]);

        $res->assertOk()->assertJsonPath('success', true);

        $att = DailyAttendance::where('user_id', $user->id)->firstOrFail();
        $this->assertSame(0, (int) $att->late_minutes);
        $this->assertSame('hadir', $att->status);
        $this->assertSame($office->id, $att->office_id);
    }

    public function test_when_shift_enabled_dynamically_late_minutes_calculated_from_shift_start_and_tolerance(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 27, 8, 45, 0, 'Asia/Jakarta'));

        OfficeLocation::create([
            'name' => 'Kantor Madiun',
            'latitude' => -7.5489,
            'longitude' => 111.6686,
            'radius_meters' => 100,
            'valid_wifi_ips' => [],
            'wifi_incident_active' => true,
            'is_active' => true,
        ]);

        DispatchSetting::updateOrCreate(['key' => 'shift_enabled'], ['value' => ['val' => true]]);
        DispatchSetting::updateOrCreate(['key' => 'shift_start_time'], ['value' => ['val' => '08:00']]);
        DispatchSetting::updateOrCreate(['key' => 'shift_end_time'], ['value' => ['val' => '17:00']]);
        DispatchSetting::updateOrCreate(['key' => 'shift_late_tolerance_minutes'], ['value' => ['val' => 15]]);

        $user = User::factory()->create();
        $user->assignRole('Teknisi');
        Sanctum::actingAs($user);

        $res = $this->postJson('/api/attendance/check-in', [
            'latitude' => -7.5489,
            'longitude' => 111.6686,
            'accuracy' => 10,
            'selfie_base64' => $this->tinyPngBase64,
        ]);

        $res->assertOk()->assertJsonPath('success', true);

        $att = DailyAttendance::where('user_id', $user->id)->firstOrFail();
        $this->assertSame(30, (int) $att->late_minutes);
    }

    public function test_office_checkin_strictly_rejects_outside_dynamic_radius_and_accepts_after_office_updated(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 27, 9, 0, 0, 'Asia/Jakarta'));

        $office = OfficeLocation::create([
            'name' => 'Kantor Pusat Bululawang',
            'latitude' => -8.1132,
            'longitude' => 112.6415,
            'radius_meters' => 50,
            'valid_wifi_ips' => [],
            'wifi_incident_active' => true,
            'is_active' => true,
        ]);

        $user = User::factory()->create();
        $user->assignRole('Teknisi');
        Sanctum::actingAs($user);

        // User physically in Mejayan, Madiun (>120 km away from Bululawang)
        $resReject = $this->postJson('/api/attendance/check-in', [
            'latitude' => -7.5489,
            'longitude' => 111.6686,
            'accuracy' => 15,
            'selfie_base64' => $this->tinyPngBase64,
        ]);

        $resReject->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('max_radius', 50);

        // Superadmin dynamically updates office location & radius to Mejayan, Madiun (25m radius)
        $office->update([
            'name' => 'Kantor Cabang Madiun',
            'latitude' => -7.5489,
            'longitude' => 111.6686,
            'radius_meters' => 25,
        ]);

        $resAccept = $this->postJson('/api/attendance/check-in', [
            'latitude' => -7.5489,
            'longitude' => 111.6686,
            'accuracy' => 10,
            'selfie_base64' => $this->tinyPngBase64,
        ]);

        $resAccept->assertOk()->assertJsonPath('success', true);
    }

    public function test_indoor_gps_accuracy_tolerance_allows_drifted_indoor_signal_but_rejects_accurate_outside_gps(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 11, 28, 8, 27, 0, 'Asia/Jakarta'));

        OfficeLocation::create([
            'name' => 'Kantor Pusat Bululawang',
            'latitude' => -8.08194,
            'longitude' => 112.63817,
            'radius_meters' => 50,
            'valid_wifi_ips' => [],
            'wifi_incident_active' => true,
            'is_active' => true,
        ]);

        DispatchSetting::updateOrCreate(
            ['key' => 'gps_accuracy_tolerance_meters'],
            ['value' => ['val' => 100]]
        );

        $user = User::factory()->create();
        $user->assignRole('Teknisi');
        Sanctum::actingAs($user);

        // ~75 meter dari kantor dengan akurasi GPS akurat (±8m) => batas efektif 58m => DITOLAK
        $resStrictReject = $this->postJson('/api/attendance/check-in', [
            'latitude' => -8.08127,
            'longitude' => 112.63817,
            'accuracy' => 8,
            'selfie_base64' => $this->tinyPngBase64,
        ]);
        $resStrictReject->assertStatus(422)->assertJsonPath('success', false);

        // ~75 meter dari kantor dengan akurasi indoor laptop (±135m) => batas efektif 50 + 100 = 150m => DITERIMA
        $resIndoorAccept = $this->postJson('/api/attendance/check-in', [
            'latitude' => -8.08127,
            'longitude' => 112.63817,
            'accuracy' => 135,
            'selfie_base64' => $this->tinyPngBase64,
        ]);
        $resIndoorAccept->assertOk()->assertJsonPath('success', true);
    }
}
