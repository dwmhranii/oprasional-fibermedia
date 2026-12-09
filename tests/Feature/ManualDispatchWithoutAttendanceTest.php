<?php

namespace Tests\Feature;

use App\Models\Complaint;
use App\Models\Team;
use App\Models\User;
use App\Modules\Dispatch\Services\DispatchService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ManualDispatchWithoutAttendanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_manual_assignment_succeeds_even_when_no_team_members_have_checked_in(): void
    {
        // 1. Setup role & admin user
        Role::firstOrCreate(['name' => 'superadmin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'teknisi', 'guard_name' => 'web']);

        $admin = User::factory()->create(['name' => 'Superadmin']);
        $admin->assignRole('superadmin');

        // 2. Setup team with 2 members, neither has attendance today
        $team = Team::create([
            'name' => 'Team B',
            'order_index' => 2,
            'is_active' => true,
        ]);

        $tech1 = User::factory()->create(['name' => 'Teknisi 1', 'team' => 'Team B']);
        $tech1->assignRole('teknisi');
        $tech2 = User::factory()->create(['name' => 'Teknisi 2', 'team' => 'Team B']);
        $tech2->assignRole('teknisi');

        $team->members()->create(['user_id' => $tech1->id, 'role' => 'member', 'is_active' => true]);
        $team->members()->create(['user_id' => $tech2->id, 'role' => 'member', 'is_active' => true]);

        // 3. Create complaint
        $complaint = Complaint::create([
            'ticket_number' => 'COMP-TEST-001',
            'customer_name' => 'Budi Santoso',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Ijen No. 10, Malang',
            'area' => 'Klojen (Kota Malang)',
            'subject' => 'Internet Mati Total',
            'category' => 'no_signal',
            'description' => 'Kendala koneksi internet pelanggan mati total sejak pagi',
            'priority' => 'high',
            'status' => 'open',
            'created_by_id' => $admin->id,
        ]);

        // 4. Perform manual assignment
        $dispatchService = app(DispatchService::class);
        $result = $dispatchService->assignManual(
            $complaint,
            'complaint',
            $team,
            'Penugasan manual admin saat teknisi belum absen',
            $admin->id
        );

        // 5. Assertions
        $this->assertTrue($result['assigned']);
        $this->assertEquals('assigned', $result['status']);
        $this->assertEquals($team->id, $result['team']->id);

        $fresh = $complaint->fresh();
        $this->assertEquals('assigned', is_object($fresh->status) ? $fresh->status->value : $fresh->status);
        $this->assertEquals($team->id, $fresh->assigned_team_id);
        $this->assertEquals('Team B', $fresh->assigned_team);
    }

    public function test_manual_assignment_succeeds_for_psb_task(): void
    {
        // 1. Setup role & admin user
        Role::firstOrCreate(['name' => 'superadmin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'teknisi', 'guard_name' => 'web']);

        $admin = User::factory()->create(['name' => 'Superadmin 2']);
        $admin->assignRole('superadmin');

        $team = Team::create([
            'name' => 'Team PSB',
            'order_index' => 3,
            'is_active' => true,
        ]);

        $tech = User::factory()->create(['name' => 'Teknisi PSB', 'team' => 'Team PSB']);
        $tech->assignRole('teknisi');
        $team->members()->create(['user_id' => $tech->id, 'role' => 'member', 'is_active' => true]);

        // 2. Create Submission, Provisioning, and Task with nullable teknisi_id
        $submission = \App\Models\Submission::create([
            'submission_number' => 'SUB-TEST-001',
            'user_id' => $admin->id,
            'sales_id' => $admin->id,
            'customer_name' => 'Calon Pelanggan',
            'nik' => '3579012345678901',
            'phone' => '081234567891',
            'address' => 'Jl. Soekarno Hatta No. 1, Malang',
            'package_name' => 'Home 20 Mbps',
            'package_speed' => '20',
            'package_price' => 175000,
            'total_price' => 175000,
            'status' => 'approved',
        ]);

        $provisioning = \App\Models\Provisioning::create([
            'submission_id' => $submission->id,
            'admin_id' => $admin->id,
            'provisioning_number' => 'PRV-TEST-001',
            'status' => 'pending',
        ]);

        $task = \App\Models\Task::create([
            'provisioning_id' => $provisioning->id,
            'task_number' => 'TSK-TEST-002',
            'scheduled_date' => now()->toDateString(),
            'status' => 'pending',
            'assigned_by' => $admin->id,
        ]);

        // 3. Assign manual
        $dispatchService = app(DispatchService::class);
        $result = $dispatchService->assignManual(
            $task,
            'psb',
            $team,
            'Penugasan PSB manual',
            $admin->id
        );

        $this->assertTrue($result['assigned']);
        $this->assertEquals('assigned', $result['status']);
        $this->assertEquals($team->id, $result['team']->id);

        $fresh = $task->fresh();
        $this->assertEquals('assigned', is_object($fresh->status) ? $fresh->status->value : $fresh->status);
        $this->assertEquals($team->id, $fresh->assigned_team_id);
    }

    public function test_submission_approval_creates_customer_provisioning_and_dispatches_task(): void
    {
        Role::firstOrCreate(['name' => 'superadmin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        \Spatie\Permission\Models\Permission::firstOrCreate(['name' => 'submissions.approve', 'guard_name' => 'web']);

        $admin = User::factory()->create(['name' => 'Admin Tester']);
        $admin->assignRole('Admin');
        $admin->givePermissionTo('submissions.approve');

        $submission = \App\Models\Submission::create([
            'submission_number' => 'SUB-TEST-APPROVAL',
            'user_id' => $admin->id,
            'sales_id' => $admin->id,
            'customer_name' => 'Joko Anwar',
            'nik' => '3579012345678902',
            'phone' => '081234567899',
            'address' => 'Jl. Veteran No. 5, Malang',
            'package_name' => 'Home 50 Mbps',
            'package_speed' => '50',
            'package_price' => 250000,
            'total_price' => 250000,
            'status' => 'pending',
            'lat' => -7.95,
            'lng' => 112.61,
        ]);

        // Attach approved documents
        \App\Models\SubmissionDocument::create([
            'submission_id' => $submission->id,
            'document_type' => 'ktp',
            'original_name' => 'ktp.jpg',
            'path' => 'submissions/test/ktp.jpg',
            'status' => 'approved',
            'is_active' => true,
        ]);

        $request = \App\Http\Requests\Submission\ValidateSubmissionRequest::create('/api/submissions/'.$submission->id.'/validate', 'POST', [
            'status' => 'approved',
            'validation_notes' => 'Disetujui untuk instalasi lapangan',
        ]);
        $request->setContainer(app());
        $request->setUserResolver(fn () => $admin);
        $request->validateResolved();

        \Auth::login($admin);
        $controller = app(\App\Http\Controllers\Admin\SubmissionValidationController::class);
        $response = $controller->validateSubmission($request, $submission);

        $this->assertEquals(200, $response->getStatusCode());
        $data = $response->getData(true);
        $this->assertTrue($data['success']);

        $fresh = $submission->fresh();
        $this->assertEquals('approved', is_object($fresh->status) ? $fresh->status->value : $fresh->status);
        $this->assertNotNull($fresh->customer_id);

        $customer = \App\Models\Customer::find($fresh->customer_id);
        $this->assertNotNull($customer);
        $this->assertEquals('Joko Anwar', $customer->name);

        $provisioning = \App\Models\Provisioning::where('submission_id', $submission->id)->first();
        $this->assertNotNull($provisioning);

        $task = \App\Models\Task::where('provisioning_id', $provisioning->id)->first();
        $this->assertNotNull($task);
    }
}
