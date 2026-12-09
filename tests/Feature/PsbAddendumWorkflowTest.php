<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Odp;
use App\Models\Package;
use App\Models\Submission;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PsbAddendumWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected User $superadmin;
    protected User $admin;
    protected Odp $odp;
    protected Package $package;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->superadmin = User::factory()->create();
        $this->superadmin->assignRole('Superadmin');

        $this->admin = User::factory()->create();
        $this->admin->assignRole('Admin');

        $this->odp = Odp::create([
            'name' => 'ODP-TEST-01',
            'code' => 'ODP-T01',
            'port_capacity' => 16,
            'is_active' => true,
        ]);

        $this->package = Package::create([
            'name' => 'Paket Fiber 50 Mbps',
            'code' => 'FIBER-50M',
            'speed' => 50,
            'price' => 250000,
            'is_active' => true,
        ]);
    }

    public function test_duplicate_check_returns_safe_for_new_data(): void
    {
        Sanctum::actingAs($this->admin);

        $response = $this->postJson('/api/customers/check-duplicate', [
            'nik' => '3507123456780001',
            'phone' => '081234567890',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'safe')
            ->assertJsonPath('is_blacklisted', false)
            ->assertJsonPath('is_duplicate', false);
    }

    public function test_duplicate_check_returns_warning_for_existing_clean_customer(): void
    {
        Sanctum::actingAs($this->admin);

        $nik = '3507123456780002';
        $phone = '081234567891';

        Customer::create([
            'customer_code' => 'FM-TEST-0002',
            'name' => 'Pelanggan Lama',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Lama No. 2',
            'service_type' => 'pppoe',
            'debt_amount' => 0,
            'is_blacklisted' => false,
            'status' => 'active',
        ]);

        $response = $this->postJson('/api/customers/check-duplicate', [
            'nik' => $nik,
            'phone' => $phone,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'duplicate_warning')
            ->assertJsonPath('is_blacklisted', false)
            ->assertJsonPath('is_duplicate', true)
            ->assertJsonPath('matched_customer.name', 'Pelanggan Lama');
    }

    public function test_duplicate_check_returns_blacklisted_for_customer_with_debt(): void
    {
        Sanctum::actingAs($this->admin);

        $nik = '3507123456780003';
        $phone = '081234567892';

        Customer::create([
            'customer_code' => 'FM-TEST-0003',
            'name' => 'Pelanggan Nunggak',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Nunggak No. 3',
            'service_type' => 'pppoe',
            'debt_amount' => 350000,
            'is_blacklisted' => true,
            'status' => 'terminated',
        ]);

        $response = $this->postJson('/api/customers/check-duplicate', [
            'nik' => $nik,
            'phone' => $phone,
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('status', 'blacklisted')
            ->assertJsonPath('is_blacklisted', true)
            ->assertJsonPath('debt_amount', 350000);
    }

    public function test_walk_in_psb_requires_16_digit_nik(): void
    {
        Sanctum::actingAs($this->admin);

        // NIK kosong
        $response = $this->postJson('/api/psb/walk-in', [
            'name' => 'Pelanggan Baru',
            'nik' => '',
            'phone' => '081234567899',
            'installation_address' => 'Jl. Merdeka No 1',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
        ]);
        $response->assertStatus(422)
            ->assertJsonValidationErrors(['nik']);

        // NIK kurang dari 16 digit
        $response = $this->postJson('/api/psb/walk-in', [
            'name' => 'Pelanggan Baru',
            'nik' => '123456789',
            'phone' => '081234567899',
            'installation_address' => 'Jl. Merdeka No 1',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
        ]);
        $response->assertStatus(422)
            ->assertJsonValidationErrors(['nik']);
    }

    public function test_walk_in_psb_auto_acc_creates_pending_customer_and_ticket(): void
    {
        Sanctum::actingAs($this->admin);

        $payload = [
            'name' => 'Walk In Customer',
            'nik' => '3507999988880001',
            'phone' => '081299998888',
            'address' => 'Jl. Kawi No. 45, Kepanjen',
            'latitude' => -8.1345,
            'longitude' => 112.5678,
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
        ];

        $response = $this->postJson('/api/psb/walk-in', $payload);

        $response->assertStatus(201)
            ->assertJsonPath('success', true);

        // Pelanggan harus berstatus 'pending' (Addendum Seksi 3)
        $this->assertDatabaseHas('customers', [
            'phone' => '081299998888',
            'phone_normalized' => '6281299998888',
            'status' => 'pending',
            'location_source' => 'walk_in',
        ]);

        // Pengajuan Auto-ACC
        $this->assertDatabaseHas('submissions', [
            'source' => 'walk_in',
            'status' => 'approved',
        ]);

        // Tiket instalasi diterbitkan
        $this->assertDatabaseHas('provisionings', [
            'status' => 'pending',
        ]);
        $this->assertDatabaseHas('tasks', [
            'status' => 'unassigned',
        ]);
    }

    public function test_walk_in_psb_blocks_duplicate_without_confirmation(): void
    {
        Sanctum::actingAs($this->admin);

        $nik = '3507111122220001';
        $phone = '081211112222';

        Customer::create([
            'customer_code' => 'FM-TEST-0004',
            'name' => 'Cabang Pertama',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Ijen No. 1',
            'service_type' => 'pppoe',
            'debt_amount' => 0,
            'status' => 'active',
        ]);

        // Coba walk-in tanpa duplicate_confirmed
        $response = $this->postJson('/api/psb/walk-in', [
            'name' => 'Cabang Kedua',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Ijen No. 10',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('duplicate_requires_confirmation', true);

        // Coba lagi dengan duplicate_confirmed = true
        $responseSuccess = $this->postJson('/api/psb/walk-in', [
            'name' => 'Cabang Kedua',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Ijen No. 10',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
            'duplicate_confirmed' => true,
        ]);

        $responseSuccess->assertStatus(201)
            ->assertJsonPath('success', true);
    }

    public function test_walk_in_psb_blocks_blacklist_without_superadmin_override(): void
    {
        Sanctum::actingAs($this->admin);

        $nik = '3507999911110001';
        $phone = '081299991111';

        Customer::create([
            'customer_code' => 'FM-TEST-0005',
            'name' => 'Pelanggan Blacklist',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Merdeka No 2',
            'service_type' => 'pppoe',
            'debt_amount' => 500000,
            'is_blacklisted' => true,
            'status' => 'terminated',
        ]);

        // Admin biasa coba walk-in -> diblokir
        $response = $this->postJson('/api/psb/walk-in', [
            'name' => 'Pelanggan Blacklist',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Merdeka No 2',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('category', 'blacklisted');

        // Superadmin override dengan alasan tertulis
        Sanctum::actingAs($this->superadmin);

        $responseOverride = $this->postJson('/api/psb/walk-in', [
            'name' => 'Pelanggan Blacklist',
            'nik' => $nik,
            'phone' => $phone,
            'address' => 'Jl. Merdeka No 2',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
            'superadmin_override' => true,
            'superadmin_override_reason' => 'Telah dibuat surat perjanjian pelunasan hutang lama.',
        ]);

        $responseOverride->assertStatus(201)
            ->assertJsonPath('success', true);
    }

    public function test_provisioning_queue_tabs_filter_unassigned_into_installation_and_qa_into_validation(): void
    {
        Sanctum::actingAs($this->admin);

        // 1. Buat PSB Walk-in baru (otomatis terbit Provisioning & Task unassigned)
        $walkInResponse = $this->postJson('/api/psb/walk-in', [
            'name' => 'Pelanggan Baru Tab Test',
            'nik' => '3507111122223333',
            'phone' => '081233334444',
            'address' => 'Jl. Pengujian Tab Antrean No 1',
            'package_id' => $this->package->id,
            'odp_id' => $this->odp->id,
        ]);
        $walkInResponse->assertStatus(201);
        $provisioningId = $walkInResponse->json('data.provisioning.id');

        // 2. Query Tab 2: Proses Instalasi -> Wajib memuat tiket unassigned ini
        $installationResponse = $this->getJson('/api/provisionings?queue_tab=installation');
        $installationResponse->assertStatus(200);
        $installationIds = collect($installationResponse->json('data'))->pluck('id')->toArray();
        $this->assertContains($provisioningId, $installationIds);

        // 3. Query Tab 3: Validasi QA/PIC -> Dilarang memuat tiket yang belum ditugaskan/belum dikerjakan
        $qaResponse = $this->getJson('/api/provisionings?queue_tab=qa_validation');
        $qaResponse->assertStatus(200);
        $qaIds = collect($qaResponse->json('data'))->pluck('id')->toArray();
        $this->assertNotContains($provisioningId, $qaIds);

        // 4. Simulasi teknisi menyelesaikan pengerjaan lapangan & submit QA
        $task = \App\Models\Task::where('provisioning_id', $provisioningId)->first();
        $this->assertNotNull($task);
        $task->update([
            'status' => 'phase_1_submitted',
            'review_status' => 'needs_review',
            'qa_submitted_at' => now(),
        ]);

        // 5. Sekarang tiket harus PINDAH ke Tab 3: Validasi QA/PIC dan KELUAR dari Tab 2: Proses Instalasi
        $installationResponseAfter = $this->getJson('/api/provisionings?queue_tab=installation');
        $installationIdsAfter = collect($installationResponseAfter->json('data'))->pluck('id')->toArray();
        $this->assertNotContains($provisioningId, $installationIdsAfter);

        $qaResponseAfter = $this->getJson('/api/provisionings?queue_tab=qa_validation');
        $qaIdsAfter = collect($qaResponseAfter->json('data'))->pluck('id')->toArray();
        $this->assertContains($provisioningId, $qaIdsAfter);

        // 6. QA menyetujui & tiket selesai -> Pindah ke Tab 4: Selesai / Dibatalkan
        $task->update([
            'status' => 'completed',
            'review_status' => 'approved',
            'completed_at' => now(),
        ]);

        $qaResponseFinal = $this->getJson('/api/provisionings?queue_tab=qa_validation');
        $this->assertNotContains($provisioningId, collect($qaResponseFinal->json('data'))->pluck('id')->toArray());

        $completedResponse = $this->getJson('/api/provisionings?queue_tab=completed');
        $this->assertContains($provisioningId, collect($completedResponse->json('data'))->pluck('id')->toArray());
    }
}
