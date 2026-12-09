<?php

namespace Tests\Feature\Tickets;

use App\Enums\TaskStatus;
use App\Models\AssignmentLog;
use App\Models\Complaint;
use App\Models\Customer;
use App\Models\Media;
use App\Models\Package;
use App\Models\Phase2Requirement;
use App\Models\Task;
use App\Models\Team;
use App\Models\TicketAttendance;
use App\Models\TicketEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class TicketUnifiedSyncTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected Team $team;
    protected Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'Superadmin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'Teknisi', 'guard_name' => 'web']);

        $this->admin = User::factory()->create(['email' => 'admin.ticket@fibermedia.test']);
        $this->admin->assignRole('Admin');
        $perm = \Spatie\Permission\Models\Permission::firstOrCreate(['name' => 'complaints.review', 'guard_name' => 'web']);
        $this->admin->givePermissionTo($perm);

        $this->team = Team::create(['name' => 'Team Delta', 'is_active' => true]);

        $pkg = Package::create([
            'code' => 'PKG-100',
            'name' => 'Paket 100M',
            'speed_mbps' => 100,
            'price' => 350000,
            'is_active' => true,
        ]);

        $this->customer = Customer::create([
            'customer_code' => 'CUST-TICKET-01',
            'name' => 'Siti Aminah',
            'phone' => '081299887766',
            'address' => 'Jl. Kawi No. 10 Malang',
            'service_type' => 'pppoe',
            'package_id' => $pkg->id,
            'status' => 'active',
        ]);
    }

    public function test_complaint_unified_detail_returns_all_5_tabs_data(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-2026-0001',
            'customer_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_phone' => $this->customer->phone,
            'customer_address' => $this->customer->address,
            'assigned_team_id' => $this->team->id,
            'category' => 'slow_speed',
            'created_by_id' => $this->admin->id,
            'status' => 'in_progress',
            'review_status' => 'pending',
            'review_flags' => ['lokasi_jauh'],
            'area' => 'Klojen',
            'priority' => 'medium',
            'subject' => 'Internet lambat',
            'description' => 'Redaman drop ke -29dBm',
        ]);

        // 1. Add assignment log
        AssignmentLog::create([
            'assignable_type' => Complaint::class,
            'assignable_id' => $complaint->id,
            'team_id' => $this->team->id,
            'action' => 'assigned',
            'actor_id' => $this->admin->id,
            'reason' => 'Penugasan otomatis sistem',
        ]);

        // 2. Add ticket event
        TicketEvent::create([
            'eventable_type' => Complaint::class,
            'eventable_id' => $complaint->id,
            'actor_id' => $this->admin->id,
            'event' => 'status_changed',
            'from_status' => 'open',
            'to_status' => 'in_progress',
            'occurred_at' => now(),
        ]);

        // 3. Add technician attendance
        $tech = User::factory()->create(['name' => 'Teknisi Alfa']);
        TicketAttendance::create([
            'attendable_type' => Complaint::class,
            'attendable_id' => $complaint->id,
            'user_id' => $tech->id,
            'lat' => -7.9824,
            'lng' => 112.6304,
            'accuracy' => 8.5,
            'distance_meters' => 25.0,
            'geofence_status' => 'inside',
            'captured_at' => now(),
            'received_at' => now(),
        ]);

        // Query unified detail
        $res = $this->actingAs($this->admin)->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail");

        $res->assertStatus(200)
            ->assertJsonPath('data.ticket.ticket_number', 'CMP-2026-0001')
            ->assertJsonPath('data.ticket.status', 'in_progress')
            ->assertJsonPath('data.ticket.assigned_team_id', $this->team->id)
            ->assertJsonPath('data.ticket.review_status', 'pending');

        // Check tabs payload
        $this->assertNotEmpty($res->json('data.assignment_logs'));
        $this->assertNotEmpty($res->json('data.ticket_events'));
        $this->assertNotEmpty($res->json('data.evidence.attendances'));
        $this->assertEquals('inside', $res->json('data.evidence.attendances.0.geofence_status'));
    }

    public function test_phase_2_waive_workflow(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-WAIVE-01',
            'customer_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_phone' => $this->customer->phone,
            'customer_address' => $this->customer->address,
            'category' => 'equipment',
            'created_by_id' => $this->admin->id,
            'status' => 'resolved',
            'area' => 'Sukun',
            'subject' => 'Modem Mati',
            'description' => 'Adaptor rusak',
        ]);

        $tech = User::factory()->create(['name' => 'Teknisi Izin']);
        $req = Phase2Requirement::create([
            'assignable_type' => Complaint::class,
            'assignable_id' => $complaint->id,
            'user_id' => $tech->id,
            'required_at' => now(),
        ]);

        $res = $this->actingAs($this->admin)->putJson("/api/admin/tickets/complaint/{$complaint->id}/phase-2-waive", [
            'user_id' => $tech->id,
            'reason' => 'Teknisi izin sakit mendadak setelah perbaikan teknis selesai',
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('success', true);

        $req->refresh();
        $this->assertEquals($this->admin->id, $req->waived_by_id);
        $this->assertEquals('Teknisi izin sakit mendadak setelah perbaikan teknis selesai', $req->waive_reason);
    }

    public function test_task_unified_detail_returns_all_5_tabs_data(): void
    {
        $task = Task::factory()->create([
            'assigned_team_id' => $this->team->id,
            'review_status' => 'flagged',
            'review_flags' => ['redaman_tinggi'],
            'status' => TaskStatus::COMPLETED->value,
        ]);

        $res = $this->actingAs($this->admin)->getJson("/api/admin/dispatch/tickets/task/{$task->id}/unified-detail");

        $res->assertStatus(200)
            ->assertJsonPath('data.ticket.task_number', $task->task_number)
            ->assertJsonPath('data.ticket.assigned_team_id', $this->team->id)
            ->assertJsonPath('data.ticket.review_status', 'flagged')
            ->assertJsonPath('data.ticket.review_flags.0', 'redaman_tinggi');
    }

    public function test_complaint_phase1_telemetry_and_admin_approval_after_qa(): void
    {
        $woPerm = \Spatie\Permission\Models\Permission::firstOrCreate(['name' => 'workorders.view', 'guard_name' => 'web']);
        $this->admin->givePermissionTo($woPerm);

        $odp = \App\Models\Odp::create([
            'code' => 'ODP-TEST-09',
            'name' => 'ODP Test Kepanjen 09',
            'port_capacity' => 8,
            'latitude' => -8.0801,
            'longitude' => 112.6301,
            'is_active' => true,
        ]);

        $this->customer->update([
            'odp_id' => $odp->id,
            'odp_port' => 3,
            'onu_index' => 'ZTEG-123456',
        ]);

        $complaint = Complaint::create([
            'ticket_number' => 'COMP-SYNC-TEL-01',
            'customer_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_phone' => $this->customer->phone,
            'customer_address' => $this->customer->address,
            'category' => 'no_signal',
            'created_by_id' => $this->admin->id,
            'assigned_team_id' => $this->team->id,
            'status' => 'in_progress',
            'area' => 'Kepanjen',
            'subject' => 'LOS Merah',
            'description' => 'Kabel putus',
        ]);

        $workflow = app(\App\Modules\Field\Services\PhaseWorkflowService::class);
        $workflow->submitPhase1($complaint, $this->admin, [
            'odp' => $odp->code,
            'port' => 3,
            'onu_index' => 'ZTEG-123456',
            'redaman' => '-19.2',
            'resolution_category' => 'cable_broken',
            'notes' => 'Splicing ulang selesai',
        ]);

        $detailAfterP1 = $this->actingAs($this->admin)
            ->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail");

        $detailAfterP1->assertStatus(200)
            ->assertJsonPath('data.phase1.odp_code', 'ODP-TEST-09')
            ->assertJsonPath('data.phase1.odp_port', 3)
            ->assertJsonPath('data.phase1.onu_index', 'ZTEG-123456')
            ->assertJsonPath('data.phase1.optical_power', '-19.2')
            ->assertJsonPath('data.ticket.is_admin_finalized', false);

        // QA/PIC approves -> Admin still sees ticket waiting for Admin final approval
        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/approve", ['note' => 'QA Oke'])
            ->assertStatus(200);

        $detailAfterQa = $this->actingAs($this->admin)
            ->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail");

        $detailAfterQa->assertStatus(200)
            ->assertJsonPath('data.ticket.review_status', 'approved')
            ->assertJsonPath('data.ticket.is_admin_finalized', false);

        $woService = app(\App\Services\WorkOrderService::class);
        $needsReviewItem = $woService->getTechnicianWorkOrders($this->admin, ['type' => 'complaint', 'tab' => 'needs_review'])
            ->firstWhere('raw_id', $complaint->id);
        $this->assertNotNull($needsReviewItem);
        $this->assertFalse($needsReviewItem['is_admin_finalized']);

        // Admin executes final approval & solve -> now finalized and moved to completed
        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/solve")
            ->assertStatus(200);

        $detailAfterAdmin = $this->actingAs($this->admin)
            ->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail");

        $detailAfterAdmin->assertStatus(200)
            ->assertJsonPath('data.ticket.is_admin_finalized', true);

        $completedItem = $woService->getTechnicianWorkOrders($this->admin, ['type' => 'complaint', 'tab' => 'completed'])
            ->firstWhere('raw_id', $complaint->id);
        $this->assertNotNull($completedItem);
        $this->assertTrue($completedItem['is_admin_finalized']);
    }
}
