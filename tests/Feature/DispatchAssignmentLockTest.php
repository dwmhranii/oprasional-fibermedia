<?php

namespace Tests\Feature;

use App\Enums\ComplaintCategory;
use App\Enums\ComplaintPriority;
use App\Enums\ComplaintStatus;
use App\Models\Complaint;
use App\Models\ComplaintLog;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DispatchAssignmentLockTest extends TestCase
{
    use RefreshDatabase;

    protected User $superadmin;
    protected Team $teamA;
    protected Team $teamB;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);

        $this->superadmin = User::factory()->create(['status' => 'active']);
        $this->superadmin->assignRole('Superadmin');

        $this->teamA = Team::create(['name' => 'Team Lock A', 'order_index' => 1, 'is_active' => true]);
        $this->teamB = Team::create(['name' => 'Team Lock B', 'order_index' => 2, 'is_active' => true]);

        $techA = User::factory()->create(['status' => 'active', 'team' => $this->teamA->name]);
        $techA->assignRole('Teknisi');
        $this->teamA->members()->create(['user_id' => $techA->id, 'joined_at' => now()]);

        $techB = User::factory()->create(['status' => 'active', 'team' => $this->teamB->name]);
        $techB->assignRole('Teknisi');
        $this->teamB->members()->create(['user_id' => $techB->id, 'joined_at' => now()]);
    }

    public function test_assignment_can_be_modified_when_assigned_but_not_otw_yet(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-LOCK-001',
            'customer_name' => 'Pelanggan Test',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Test',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::ASSIGNED,
            'assigned_team_id' => $this->teamA->id,
            'assigned_at' => now(),
            'subject' => 'Uji Lock',
            'description' => 'Tiket baru assigned, belum OTW',
            'created_by_id' => $this->superadmin->id,
        ]);

        $detail = $this->actingAs($this->superadmin)
            ->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail")
            ->assertOk();

        $this->assertTrue($detail->json('data.ticket.can_modify_assignment'));

        $this->actingAs($this->superadmin)
            ->postJson('/api/dispatch/manual-assign', [
                'ticket_type' => 'complaint',
                'ticket_id' => $complaint->id,
                'team_id' => $this->teamB->id,
                'reason' => 'Pindah tim sebelum OTW',
            ])
            ->assertOk();

        $this->assertEquals($this->teamB->id, $complaint->fresh()->assigned_team_id);
    }

    public function test_assignment_locked_once_technician_is_otw_or_working_or_resolved(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-LOCK-002',
            'customer_name' => 'Pelanggan Test 2',
            'customer_phone' => '081234567891',
            'customer_address' => 'Jl. Test 2',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::IN_PROGRESS,
            'assigned_team_id' => $this->teamA->id,
            'assigned_at' => now()->subMinutes(10),
            'subject' => 'Uji Lock OTW',
            'description' => 'Teknisi sudah jalan',
            'created_by_id' => $this->superadmin->id,
        ]);

        ComplaintLog::create([
            'complaint_id' => $complaint->id,
            'from_status' => 'assigned',
            'to_status' => 'in_progress',
            'action' => 'on_the_way',
            'actor_id' => $this->superadmin->id,
            'actor_role' => 'Teknisi',
            'notes' => 'Berangkat ke lokasi',
        ]);

        $detail = $this->actingAs($this->superadmin)
            ->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail")
            ->assertOk();

        $this->assertFalse($detail->json('data.ticket.can_modify_assignment'));

        $this->actingAs($this->superadmin)
            ->postJson('/api/dispatch/manual-assign', [
                'ticket_type' => 'complaint',
                'ticket_id' => $complaint->id,
                'team_id' => $this->teamB->id,
                'reason' => 'Coba ganti saat sudah OTW',
            ])
            ->assertStatus(422);

        $this->actingAs($this->superadmin)
            ->postJson("/api/dispatch/tickets/complaint/{$complaint->id}/dispatch-now")
            ->assertStatus(422);

        // Juga terkunci saat Resolved
        $complaint->update(['status' => ComplaintStatus::RESOLVED]);
        $detailResolved = $this->actingAs($this->superadmin)
            ->getJson("/api/admin/dispatch/tickets/complaint/{$complaint->id}/unified-detail")
            ->assertOk();

        $this->assertFalse($detailResolved->json('data.ticket.can_modify_assignment'));
    }
}
