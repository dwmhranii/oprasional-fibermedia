<?php

namespace Tests\Feature;

use App\Models\Complaint;
use App\Models\Customer;
use App\Models\NumberingSetting;
use App\Models\QaTeamMapping;
use App\Models\Task;
use App\Models\Team;
use App\Models\User;
use App\Services\FileUploadService;
use App\Services\NumberingService;
use App\Services\WorkOrderService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class PrdV14FeaturesTest extends TestCase
{
    use RefreshDatabase;

    protected User $superadmin;
    protected User $admin;
    protected User $qaUser;
    protected Team $teamA;
    protected Team $teamB;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'Superadmin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'QA', 'guard_name' => 'web']);

        Permission::firstOrCreate(['name' => 'settings.manage', 'guard_name' => 'web']);
        Permission::firstOrCreate(['name' => 'workorders.view', 'guard_name' => 'web']);
        Permission::firstOrCreate(['name' => 'complaints.review', 'guard_name' => 'web']);

        $roleSuper = Role::where('name', 'Superadmin')->first();
        $roleSuper->givePermissionTo(['settings.manage', 'workorders.view', 'complaints.review']);

        $roleAdmin = Role::where('name', 'Admin')->first();
        $roleAdmin->givePermissionTo(['workorders.view', 'complaints.review']);

        $roleQa = Role::where('name', 'QA')->first();
        $roleQa->givePermissionTo(['workorders.view', 'complaints.review']);

        $this->superadmin = User::factory()->create(['name' => 'Super Admin', 'status' => 'active']);
        $this->superadmin->assignRole('Superadmin');

        $this->admin = User::factory()->create(['name' => 'Admin Regular', 'status' => 'active']);
        $this->admin->assignRole('Admin');

        $this->qaUser = User::factory()->create(['name' => 'QA Lead', 'status' => 'active']);
        $this->qaUser->assignRole('QA');

        $this->teamA = Team::create(['name' => 'Team A', 'code' => 'TMA', 'is_active' => true]);
        $this->teamB = Team::create(['name' => 'Team B', 'code' => 'TMB', 'is_active' => true]);
    }

    public function test_numbering_service_generates_atomic_formats_and_updates_settings(): void
    {
        $service = app(NumberingService::class);

        $psb1 = $service->generate('psb');
        $this->assertMatchesRegularExpression('/^PSB-\d{8}-0001$/', $psb1);

        $psb2 = $service->generate('psb');
        $this->assertMatchesRegularExpression('/^PSB-\d{8}-0002$/', $psb2);

        $comp1 = $service->generate('complaint');
        $this->assertMatchesRegularExpression('/^COMP-\d{8}-0001$/', $comp1);

        $cust1 = $service->generate('customer');
        $this->assertMatchesRegularExpression('/^FM-\d{6}-0001$/', $cust1);

        // Update format via Superadmin API
        $response = $this->actingAs($this->superadmin)
            ->putJson('/api/numbering-settings/psb', [
                'prefix' => 'PASANG',
                'date_format' => 'YYYYMM',
                'delimiter' => '/',
                'sequence_length' => 5,
                'reset_cycle' => 'monthly',
            ]);

        $response->assertStatus(200);
        $response->assertJsonPath('success', true);

        $updatedPsb = $service->generate('psb');
        $this->assertMatchesRegularExpression('/^PASANG\/\d{6}\/00001$/', $updatedPsb);
    }

    public function test_qa_team_mapping_filters_work_orders(): void
    {
        $cust = Customer::create([
            'customer_code' => 'FM-202611-0099',
            'name' => 'Pelanggan Test',
            'phone' => '081234567890',
            'address' => 'Jl. Mawar',
            'status' => 'active',
        ]);

        $compA = Complaint::create([
            'ticket_number' => 'COMP-20261121-0001',
            'customer_id' => $cust->id,
            'customer_name' => $cust->name,
            'customer_phone' => $cust->phone,
            'customer_address' => $cust->address,
            'area' => 'Klojen',
            'category' => 'no_signal',
            'created_by_id' => $this->admin->id,
            'assigned_team_id' => $this->teamA->id,
            'assigned_team' => $this->teamA->name,
            'status' => 'in_progress',
            'priority' => 'medium',
            'subject' => 'Internet Mati Team A',
            'description' => 'Kendala di Team A',
        ]);

        $compB = Complaint::create([
            'ticket_number' => 'COMP-20261121-0002',
            'customer_id' => $cust->id,
            'customer_name' => $cust->name,
            'customer_phone' => $cust->phone,
            'customer_address' => $cust->address,
            'area' => 'Klojen',
            'category' => 'no_signal',
            'created_by_id' => $this->admin->id,
            'assigned_team_id' => $this->teamB->id,
            'assigned_team' => $this->teamB->name,
            'status' => 'in_progress',
            'priority' => 'medium',
            'subject' => 'Internet Mati Team B',
            'description' => 'Kendala di Team B',
        ]);

        $woService = app(WorkOrderService::class);

        // 1. Tanpa mapping (default): QA memantau SEMUA tim
        $ordersAll = $woService->getTechnicianWorkOrders($this->qaUser);
        $this->assertCount(2, $ordersAll);

        // 2. Petakan QA ke Team A saja
        QaTeamMapping::create([
            'qa_user_id' => $this->qaUser->id,
            'team_id' => $this->teamA->id,
        ]);

        $ordersFiltered = $woService->getTechnicianWorkOrders($this->qaUser);
        $this->assertCount(1, $ordersFiltered);
        $this->assertEquals('COMP-20261121-0001', $ordersFiltered->first()['ticket_number']);
    }

    public function test_superadmin_force_close_with_mandatory_reason(): void
    {
        $cust = Customer::create([
            'customer_code' => 'FM-202611-0088',
            'name' => 'Pelanggan Override',
            'phone' => '081234567899',
            'address' => 'Jl. Anggrek',
            'status' => 'active',
        ]);

        $complaint = Complaint::create([
            'ticket_number' => 'COMP-20261121-0003',
            'customer_id' => $cust->id,
            'customer_name' => $cust->name,
            'customer_phone' => $cust->phone,
            'customer_address' => $cust->address,
            'area' => 'Klojen',
            'category' => 'no_signal',
            'created_by_id' => $this->admin->id,
            'status' => 'in_progress',
            'priority' => 'critical',
            'subject' => 'Kabel Terbakar',
            'description' => 'Kabel terbakar di lapangan',
        ]);

        // Regular admin blocked from force-close
        $adminResp = $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/force-close", [
                'reason' => 'Force close oleh admin biasa',
            ]);
        $adminResp->assertStatus(403);

        // Superadmin without reason blocked
        $emptyReasonResp = $this->actingAs($this->superadmin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/force-close", [
                'reason' => '',
            ]);
        $emptyReasonResp->assertStatus(422);

        // Superadmin with valid reason succeeds
        $superResp = $this->actingAs($this->superadmin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/force-close", [
                'reason' => 'Penyelesaian darurat force majeure instruksi pimpinan',
            ]);
        $superResp->assertStatus(200);
        $superResp->assertJsonPath('success', true);

        $this->assertContains($complaint->fresh()->status->value, ['resolved', 'closed']);
    }

    public function test_file_upload_service_rejects_files_exceeding_tolerance(): void
    {
        $uploadService = app(FileUploadService::class);

        // Create dummy file > 500 KB without requiring GD
        $largeFile = UploadedFile::fake()->create('big_photo.jpg', 600, 'image/jpeg'); // 600 KB

        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('Ukuran gambar melebihi batas toleransi kompresi klien (maksimal 500 KB).');

        $uploadService->uploadFile($largeFile);
    }
}
