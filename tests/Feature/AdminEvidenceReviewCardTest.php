<?php

namespace Tests\Feature;

use App\Enums\ComplaintCategory;
use App\Enums\ComplaintPriority;
use App\Enums\ComplaintStatus;
use App\Enums\TaskStatus;
use App\Models\Complaint;
use App\Models\Media;
use App\Models\Provisioning;
use App\Models\Submission;
use App\Models\Task;
use App\Models\Team;
use App\Models\TicketAttendance;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AdminEvidenceReviewCardTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $technician;

    protected Team $team;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);

        $this->admin = User::factory()->create(['name' => 'Admin Tinjau', 'status' => 'active']);
        $this->admin->assignRole('Admin');

        $this->team = Team::create([
            'name' => 'Team Tinjau Bukti',
            'order_index' => 1,
            'is_active' => true,
        ]);

        $this->technician = User::factory()->create([
            'name' => 'Teknisi Uji Bukti',
            'status' => 'active',
            'team' => $this->team->name,
        ]);
        $this->technician->assignRole('Teknisi');
    }

    public function test_admin_can_approve_and_reset_individual_evidence_items_on_complaint(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-EV-001',
            'customer_name' => 'Pelanggan Bukti',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Bukti No. 1',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::RESOLVED,
            'assigned_team_id' => $this->team->id,
            'phase_1_completed_at' => now()->subMinutes(20),
            'phase_2_completed_at' => now()->subMinutes(18),
            'qa_submitted_at' => now()->subMinutes(20),
            'qa_deadline_at' => now()->subMinutes(5),
            'review_status' => 'pending_qa',
            'subject' => 'Uji Tinjauan Bukti',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        Media::create([
            'mediable_type' => Complaint::class,
            'mediable_id' => $complaint->id,
            'kind' => 'before',
            'disk' => 'private',
            'path' => 'evidence/before.jpg',
            'size' => 1024,
            'uploaded_by_id' => $this->technician->id,
        ]);

        $approveRes = $this->actingAs($this->admin)->postJson(
            "/api/work-orders/complaint/{$complaint->id}/evidence/review",
            [
                'item_keys' => ['phase1_before'],
                'decision' => 'approved',
            ]
        );

        $approveRes->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.admin_evidence_approvals.phase1_before.status', 'approved')
            ->assertJsonPath('data.admin_evidence_approvals.phase1_before.reviewed_by_id', $this->admin->id);

        // Pastikan muncul pada unified-detail dan ticket_events
        $detailRes = $this->actingAs($this->admin)->getJson(
            "/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail"
        );
        $detailRes->assertOk()
            ->assertJsonPath('data.ticket.admin_evidence_approvals.phase1_before.status', 'approved')
            ->assertJsonPath('data.ticket.admin_evidence_approvals.phase1_before.reviewed_by_name', 'Admin Tinjau');

        $this->assertDatabaseHas('ticket_events', [
            'eventable_type' => Complaint::class,
            'eventable_id' => $complaint->id,
            'event' => 'admin_evidence_reviewed',
            'actor_id' => $this->admin->id,
        ]);

        // Reset kembali ke pending
        $resetRes = $this->actingAs($this->admin)->postJson(
            "/api/work-orders/complaint/{$complaint->id}/evidence/review",
            [
                'item_keys' => ['phase1_before'],
                'decision' => 'pending',
            ]
        );
        $resetRes->assertOk();
        $this->assertNull($complaint->fresh()->admin_evidence_approvals);
    }

    public function test_admin_can_bulk_approve_and_reject_requires_reason_on_psb_task(): void
    {
        $submission = Submission::factory()->create([
            'customer_name' => 'Pelanggan PSB Bukti',
            'lat' => -8.080000,
            'lng' => 112.630000,
            'status' => 'approved',
        ]);

        $provisioning = Provisioning::create([
            'provisioning_number' => 'PRV-EV-01',
            'submission_id' => $submission->id,
            'admin_id' => $this->admin->id,
            'status' => 'ready',
        ]);

        $task = Task::create([
            'task_number' => 'TSK-EV-01',
            'provisioning_id' => $provisioning->id,
            'assigned_team_id' => $this->team->id,
            'assigned_team' => $this->team->name,
            'teknisi_id' => $this->technician->id,
            'status' => TaskStatus::PHASE_1_SUBMITTED,
            'review_status' => 'approved',
        ]);

        $selfie = Media::create([
            'mediable_type' => Task::class,
            'mediable_id' => $task->id,
            'kind' => 'selfie',
            'disk' => 'private',
            'path' => 'evidence/selfie.jpg',
            'size' => 2048,
            'uploaded_by_id' => $this->technician->id,
        ]);

        $attendance = TicketAttendance::create([
            'attendable_type' => Task::class,
            'attendable_id' => $task->id,
            'user_id' => $this->technician->id,
            'selfie_media_id' => $selfie->id,
            'lat' => -8.08001,
            'lng' => 112.63001,
            'accuracy' => 12,
            'distance_meters' => 5,
            'geofence_status' => 'inside',
            'captured_at' => now(),
            'received_at' => now(),
        ]);

        // Bulk approve
        $bulkRes = $this->actingAs($this->admin)->postJson(
            "/api/work-orders/psb/{$task->id}/evidence/review",
            [
                'item_keys' => ['phase1_before', "attendance:{$attendance->id}"],
                'decision' => 'approved',
            ]
        );
        $bulkRes->assertOk()
            ->assertJsonPath('data.admin_evidence_approvals.phase1_before.status', 'approved')
            ->assertJsonPath("data.admin_evidence_approvals.attendance:{$attendance->id}.status", 'approved');

        // Reject tanpa alasan -> 422 Bahasa Indonesia
        $invalidReject = $this->actingAs($this->admin)->postJson(
            "/api/work-orders/psb/{$task->id}/evidence/review",
            [
                'item_keys' => ['phase1_after'],
                'decision' => 'rejected',
            ]
        );
        $invalidReject->assertStatus(422)
            ->assertJsonValidationErrors(['note']);

        // Reject dengan alasan valid
        $validReject = $this->actingAs($this->admin)->postJson(
            "/api/work-orders/psb/{$task->id}/evidence/review",
            [
                'item_keys' => ['phase1_after'],
                'decision' => 'rejected',
                'note' => 'Foto sesudah tidak fokus dan tidak terlihat label ODP',
            ]
        );
        $validReject->assertOk()
            ->assertJsonPath('data.admin_evidence_approvals.phase1_after.status', 'rejected')
            ->assertJsonPath('data.admin_evidence_approvals.phase1_after.note', 'Foto sesudah tidak fokus dan tidak terlihat label ODP');
    }

    public function test_technician_cannot_review_evidence_items(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-EV-403',
            'customer_name' => 'Pelanggan 403',
            'customer_phone' => '081234567891',
            'customer_address' => 'Jl. Bukti No. 2',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::LOW,
            'status' => ComplaintStatus::RESOLVED,
            'assigned_team_id' => $this->team->id,
            'subject' => 'Uji Izin Tinjau',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        $res = $this->actingAs($this->technician)->postJson(
            "/api/work-orders/complaint/{$complaint->id}/evidence/review",
            [
                'item_keys' => ['phase1_before'],
                'decision' => 'approved',
            ]
        );

        $res->assertStatus(403);
    }
}
