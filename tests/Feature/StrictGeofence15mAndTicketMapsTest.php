<?php

namespace Tests\Feature;

use App\Enums\ComplaintStatus;
use App\Models\Complaint;
use App\Models\Customer;
use App\Models\DailyAttendance;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StrictGeofence15mAndTicketMapsTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected User $technician;
    protected Team $team;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');

        $this->seed(RolesAndPermissionsSeeder::class);

        $this->admin = User::factory()->create(['status' => 'active', 'name' => 'Admin CS']);
        $this->admin->assignRole('Admin');

        $this->technician = User::factory()->create(['status' => 'active', 'name' => 'Teknisi 1 - Team A']);
        $this->technician->assignRole('Teknisi');

        $this->team = Team::create([
            'name' => 'Team A',
            'order_index' => 1,
            'is_active' => true,
        ]);

        TeamMember::create([
            'team_id' => $this->team->id,
            'user_id' => $this->technician->id,
            'joined_at' => now(),
        ]);

        DailyAttendance::create([
            'user_id' => $this->technician->id,
            'work_date' => now()->toDateString(),
            'status' => 'hadir',
            'check_in_at' => now(),
        ]);
    }

    public function test_creating_complaint_requires_customer_coordinates_or_maps_url(): void
    {
        $tinyPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

        // 1. Tanpa koordinat & tanpa maps_url -> ditolak HTTP 422
        $resMissing = $this->actingAs($this->admin)->postJson('/api/complaints', [
            'customer_name' => 'Budi Santoso',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Raya Bululawang No. 10',
            'area' => 'Bululawang (Kabupaten Malang)',
            'category' => 'no_signal',
            'subject' => 'LOS Merah',
            'description' => 'Indikator LOS berkedip merah sejak pagi.',
            'priority' => 'high',
            'attachments' => [UploadedFile::fake()->createWithContent('wa.png', $tinyPng)],
        ]);

        $resMissing->assertStatus(422);
        $resMissing->assertJsonValidationErrors(['customer_lat', 'customer_lng']);

        // 2. Dengan tautan Sharelock Google Maps -> berhasil diekstrak & disimpan (HTTP 201)
        $customer = Customer::create([
            'customer_code' => 'CUST-MAPS-01',
            'name' => 'Budi Santoso',
            'phone' => '081234567890',
            'address' => 'Jl. Raya Bululawang No. 10',
            'status' => 'active',
        ]);

        $resWithMapsUrl = $this->actingAs($this->admin)->postJson('/api/complaints', [
            'customer_id' => $customer->id,
            'customer_name' => 'Budi Santoso',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Raya Bululawang No. 10',
            'maps_url' => 'https://maps.google.com/?q=-8.113200,112.641500',
            'area' => 'Bululawang (Kabupaten Malang)',
            'category' => 'no_signal',
            'subject' => 'LOS Merah',
            'description' => 'Indikator LOS berkedip merah sejak pagi.',
            'priority' => 'high',
            'attachments' => [UploadedFile::fake()->createWithContent('wa.png', $tinyPng)],
        ]);

        $resWithMapsUrl->assertStatus(201);

        $customer->refresh();
        $this->assertEqualsWithDelta(-8.113200, (float) $customer->latitude, 0.0001);
        $this->assertEqualsWithDelta(112.641500, (float) $customer->longitude, 0.0001);
    }

    public function test_phase_1_bast_signature_and_phase_2_attendance_enforce_strict_15m_distance_and_accuracy(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'COMP-20261127-15M',
            'customer_name' => 'Siti Aminah',
            'customer_phone' => '081299998888',
            'customer_address' => 'Desa Lumbangsari, Bululawang',
            'customer_lat' => -8.113200,
            'customer_lng' => 112.641500,
            'area' => 'Bululawang (Kabupaten Malang)',
            'category' => 'no_signal',
            'subject' => 'Putus Koneksi',
            'description' => 'Kabel dropcore putus.',
            'priority' => 'high',
            'status' => ComplaintStatus::IN_PROGRESS,
            'assigned_team_id' => $this->team->id,
            'created_by_id' => $this->admin->id,
        ]);

        $tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

        // 1. Phase 1 (TTD BAST) di luar radius 15m (~45m jauhnya: -8.113600, 112.641500) -> DITOLAK 422
        $resPhase1Far = $this->actingAs($this->technician)->postJson("/api/work-orders/complaint/{$complaint->id}/phase-1", [
            'photo_before_base64' => $tinyPngBase64,
            'photo_after_base64' => $tinyPngBase64,
            'signature_base64' => $tinyPngBase64,
            'optical_power_dbm' => -18.4,
            'notes' => 'Perbaikan konektor SC.',
            'latitude' => -8.113600,
            'longitude' => 112.641500,
            'accuracy' => 8.0,
        ]);

        $resPhase1Far->assertStatus(422);
        $resPhase1Far->assertJsonValidationErrors(['geofence']);

        // 2. Phase 1 (TTD BAST) jarak dekat (~3m), namun akurasi GPS > 15m (±25m) -> DITOLAK 422
        $resPhase1LowAcc = $this->actingAs($this->technician)->postJson("/api/work-orders/complaint/{$complaint->id}/phase-1", [
            'photo_before_base64' => $tinyPngBase64,
            'photo_after_base64' => $tinyPngBase64,
            'signature_base64' => $tinyPngBase64,
            'optical_power_dbm' => -18.4,
            'notes' => 'Perbaikan konektor SC.',
            'latitude' => -8.113220,
            'longitude' => 112.641510,
            'accuracy' => 25.0,
        ]);

        $resPhase1LowAcc->assertStatus(422);
        $resPhase1LowAcc->assertJsonValidationErrors(['accuracy']);

        // 3. Phase 1 (TTD BAST) di dalam lokasi pelanggan (jarak ~3m <= 15m DAN akurasi 8m <= 15m) -> BERHASIL 200
        $resPhase1Valid = $this->actingAs($this->technician)->postJson("/api/work-orders/complaint/{$complaint->id}/phase-1", [
            'photo_before_base64' => $tinyPngBase64,
            'photo_after_base64' => $tinyPngBase64,
            'signature_base64' => $tinyPngBase64,
            'optical_power_dbm' => -18.4,
            'notes' => 'Perbaikan konektor SC.',
            'latitude' => -8.113220,
            'longitude' => 112.641510,
            'accuracy' => 8.0,
        ]);

        $resPhase1Valid->assertStatus(200);
        $resPhase1Valid->assertJsonPath('success', true);

        // 4. Phase 2 (Absensi Foto Kunjungan) di luar radius 15m (~40m jauhnya) -> DITOLAK 422
        $resPhase2Far = $this->actingAs($this->technician)->postJson("/api/work-orders/complaint/{$complaint->id}/phase-2-attendance", [
            'selfie_base64' => $tinyPngBase64,
            'latitude' => -8.113560,
            'longitude' => 112.641500,
            'accuracy' => 6.0,
        ]);

        $resPhase2Far->assertStatus(422);
        $resPhase2Far->assertJsonValidationErrors(['geofence']);

        // 5. Phase 2 (Absensi Foto Kunjungan) jarak dekat (~3m) tetapi akurasi GPS > 15m (±19m) -> DITOLAK 422
        $resPhase2LowAcc = $this->actingAs($this->technician)->postJson("/api/work-orders/complaint/{$complaint->id}/phase-2-attendance", [
            'selfie_base64' => $tinyPngBase64,
            'latitude' => -8.113215,
            'longitude' => 112.641515,
            'accuracy' => 19.0,
        ]);

        $resPhase2LowAcc->assertStatus(422);
        $resPhase2LowAcc->assertJsonValidationErrors(['accuracy']);

        // 6. Phase 2 (Absensi Foto Kunjungan) jarak ~3m <= 15m DAN akurasi 7m <= 15m -> BERHASIL 200
        $resPhase2Valid = $this->actingAs($this->technician)->postJson("/api/work-orders/complaint/{$complaint->id}/phase-2-attendance", [
            'selfie_base64' => $tinyPngBase64,
            'latitude' => -8.113215,
            'longitude' => 112.641515,
            'accuracy' => 7.0,
        ]);

        $resPhase2Valid->assertStatus(200);
        $resPhase2Valid->assertJsonPath('success', true);
        $resPhase2Valid->assertJsonPath('data.geofence_status', 'inside');
    }
}
