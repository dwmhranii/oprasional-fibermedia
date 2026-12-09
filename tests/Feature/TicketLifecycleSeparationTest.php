<?php

namespace Tests\Feature;

use App\Enums\ComplaintCategory;
use App\Enums\ComplaintPriority;
use App\Enums\ComplaintStatus;
use App\Enums\ResolutionCategory;
use App\Enums\TaskStatus;
use App\Models\Complaint;
use App\Models\ComplaintAssignment;
use App\Models\Customer;
use App\Models\DailyAttendance;
use App\Models\Provisioning;
use App\Models\Submission;
use App\Models\Task;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Modules\Field\Services\PhaseWorkflowService;
use App\Services\ComplaintSlaService;
use App\Services\TicketLifecycleService;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class TicketLifecycleSeparationTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $superadmin;

    protected User $qaUser;

    protected User $tech1;

    protected Team $team;

    protected Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);

        foreach (['tickets.review', 'complaints.review', 'complaints.view_any_or_own', 'workorders.view', 'psb.view', 'tasks.update_status', 'attendance.self'] as $permName) {
            Permission::firstOrCreate(['name' => $permName, 'guard_name' => 'web']);
        }

        Role::where('name', 'Admin')->first()?->givePermissionTo(['tickets.review', 'complaints.review', 'workorders.view', 'psb.view']);
        Role::where('name', 'QA/PIC')->first()?->givePermissionTo(['tickets.review', 'complaints.review', 'workorders.view']);
        Role::where('name', 'Teknisi')->first()?->givePermissionTo(['tasks.update_status', 'attendance.self']);

        $this->admin = User::factory()->create(['name' => 'Admin Lifecycle', 'status' => 'active']);
        $this->admin->assignRole('Admin');

        $this->superadmin = User::factory()->create(['name' => 'Superadmin Lifecycle', 'status' => 'active']);
        $this->superadmin->assignRole('Superadmin');

        $this->qaUser = User::factory()->create(['name' => 'QA Lifecycle', 'status' => 'active']);
        $this->qaUser->assignRole('QA/PIC');

        $this->team = Team::create(['name' => 'Tim Lifecycle', 'order_index' => 1, 'is_active' => true]);

        $this->tech1 = User::factory()->create([
            'name' => 'Teknisi Lifecycle 1',
            'status' => 'active',
            'team' => $this->team->name,
        ]);
        $this->tech1->assignRole('Teknisi');
        TeamMember::create(['team_id' => $this->team->id, 'user_id' => $this->tech1->id, 'joined_at' => now()]);

        DailyAttendance::create([
            'user_id' => $this->tech1->id,
            'work_date' => now()->toDateString(),
            'status' => 'hadir',
            'check_in_at' => now()->subHour(),
        ]);

        $this->customer = Customer::create([
            'customer_code' => 'CUST-LC-001',
            'name' => 'Budi Santoso',
            'phone' => '081234567890',
            'address' => 'Jl. Merdeka No. 1 Malang',
            'status' => 'active',
            'latitude' => -7.9826,
            'longitude' => 112.6308,
        ]);

        DB::table('dispatch_settings')->updateOrInsert(
            ['key' => 'qa_checking_enabled'],
            ['value' => json_encode(true), 'ticket_type' => null, 'updated_at' => now()]
        );
        DB::table('dispatch_settings')->updateOrInsert(
            ['key' => 'qa_timeout_menit'],
            ['value' => json_encode(15), 'ticket_type' => null, 'updated_at' => now()]
        );
    }

    protected function createComplaint(string $ticketNumber, array $overrides = []): Complaint
    {
        return Complaint::create(array_merge([
            'ticket_number' => $ticketNumber,
            'customer_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_phone' => $this->customer->phone,
            'customer_address' => $this->customer->address,
            'customer_lat' => -7.9826,
            'customer_lng' => 112.6308,
            'area' => 'Klojen',
            'category' => ComplaintCategory::NO_SIGNAL,
            'subject' => 'LOS Merah',
            'description' => 'Putus kabel drop core',
            'priority' => ComplaintPriority::HIGH,
            'status' => ComplaintStatus::IN_PROGRESS,
            'assigned_team_id' => $this->team->id,
            'assigned_at' => now()->subMinutes(45),
            'sla_resolve_due_at' => now()->addHours(5),
            'sla_paused_seconds' => 0,
            'created_by_id' => $this->admin->id,
        ], $overrides));
    }

    protected function createPsbTask(string $taskNumber, array $overrides = []): Task
    {
        $submission = Submission::factory()->create([
            'customer_name' => 'Pelanggan PSB '.$taskNumber,
            'lat' => -7.9826,
            'lng' => 112.6308,
            'status' => 'approved',
        ]);

        $provisioning = Provisioning::create([
            'provisioning_number' => 'PRV-'.$taskNumber,
            'submission_id' => $submission->id,
            'admin_id' => $this->admin->id,
            'status' => 'ready',
        ]);

        return Task::create(array_merge([
            'task_number' => $taskNumber,
            'provisioning_id' => $provisioning->id,
            'assigned_team_id' => $this->team->id,
            'assigned_team' => $this->team->name,
            'teknisi_id' => $this->tech1->id,
            'status' => TaskStatus::IN_PROGRESS,
            'scheduled_date' => now()->toDateString(),
        ], $overrides));
    }

    public function test_all_seven_complaint_lifecycle_stages_and_psb_stats_are_cleanly_separated(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-26 10:00:00'));

        // 1. Belum Ditugaskan
        $cUnassigned = $this->createComplaint('CMP-LC-01', [
            'status' => ComplaintStatus::UNASSIGNED,
            'assigned_team_id' => null,
        ]);

        // 2. Dikerjakan (termasuk Tahap 1 selesai namun belum absen Tahap 2)
        $cInProgress = $this->createComplaint('CMP-LC-02', [
            'status' => ComplaintStatus::IN_PROGRESS,
        ]);
        $cPhase1Wait = $this->createComplaint('CMP-LC-03', [
            'status' => ComplaintStatus::PHASE_1_COMPLETED,
            'phase_1_completed_at' => now()->subMinutes(10),
        ]);

        // 3. Pending / Dijeda Pelanggan
        $cPending = $this->createComplaint('CMP-LC-04', [
            'status' => ComplaintStatus::PENDING_CUSTOMER,
            'sla_paused_at' => now()->subMinutes(15),
        ]);

        // 4. Tinjauan 1 QA/PIC (dalam batas 15 menit)
        $cQaReview = $this->createComplaint('CMP-LC-05', [
            'status' => ComplaintStatus::PHASE_1_COMPLETED,
            'phase_1_completed_at' => now()->subMinutes(8),
            'phase_2_completed_at' => now()->subMinutes(5),
            'qa_submitted_at' => now()->subMinutes(5),
            'qa_deadline_at' => now()->addMinutes(10),
            'review_status' => 'pending_qa',
        ]);

        // 5a. Tinjauan 2 Approval Admin (Lolos QA)
        $cAdminApproved = $this->createComplaint('CMP-LC-06', [
            'status' => ComplaintStatus::RESOLVED,
            'phase_1_completed_at' => now()->subMinutes(12),
            'phase_2_completed_at' => now()->subMinutes(9),
            'qa_submitted_at' => now()->subMinutes(9),
            'review_status' => 'approved',
        ]);

        // 5b. Tinjauan Langsung Admin (QA Terlewat > 15 mnt)
        $cAdminExpired = $this->createComplaint('CMP-LC-07', [
            'status' => ComplaintStatus::PHASE_1_COMPLETED,
            'phase_1_completed_at' => now()->subMinutes(25),
            'phase_2_completed_at' => now()->subMinutes(20),
            'qa_submitted_at' => now()->subMinutes(20),
            'qa_deadline_at' => now()->subMinutes(5),
            'review_status' => 'pending_qa',
        ]);

        // 6. Selesai Resmi (hanya setelah Approval Admin)
        $cCompleted = $this->createComplaint('CMP-LC-08', [
            'status' => ComplaintStatus::CLOSED,
            'phase_1_completed_at' => now()->subMinutes(50),
            'phase_2_completed_at' => now()->subMinutes(45),
            'qa_submitted_at' => now()->subMinutes(45),
            'verified_at' => now()->subMinutes(5),
            'closed_at' => now()->subMinutes(5),
            'review_status' => 'approved',
        ]);

        // 7. Dibatalkan
        $cCancelled = $this->createComplaint('CMP-LC-09', [
            'status' => ComplaintStatus::CANCELLED,
        ]);

        // Verifikasi /api/complaints/stats
        $statsRes = $this->actingAs($this->admin)->getJson('/api/complaints/stats')->assertOk();
        $statsRes->assertJsonPath('data.unassigned', 1)
            ->assertJsonPath('data.in_progress', 2)
            ->assertJsonPath('data.pending_customer', 1)
            ->assertJsonPath('data.qa_review', 1)
            ->assertJsonPath('data.admin_approval', 2)
            ->assertJsonPath('data.completed', 1)
            ->assertJsonPath('data.cancelled', 1);

        // Pastikan tiket qa_review dan admin_approval TIDAK pernah masuk completed sebelum finalisasi Admin
        $completedList = $this->actingAs($this->admin)->getJson('/api/complaints?lifecycle_stage=completed')->assertOk();
        $this->assertEquals([$cCompleted->ticket_number], collect($completedList->json('data'))->pluck('ticket_number')->all());
        $this->assertEquals('Menunggu Validasi QA/PIC', ComplaintStatus::PHASE_1_COMPLETED->label());
        $this->assertEquals('Menunggu Approval Admin', ComplaintStatus::RESOLVED->label());
        $this->assertEquals('Selesai', ComplaintStatus::CLOSED->label());

        $adminQueue = $this->actingAs($this->admin)->getJson('/api/complaints?lifecycle_stage=admin_approval')->assertOk();
        $this->assertEqualsCanonicalizing(
            [$cAdminApproved->ticket_number, $cAdminExpired->ticket_number],
            collect($adminQueue->json('data'))->pluck('ticket_number')->all()
        );

        $qaQueue = $this->actingAs($this->admin)->getJson('/api/complaints?lifecycle_stage=qa_review')->assertOk();
        $this->assertEquals([$cQaReview->ticket_number], collect($qaQueue->json('data'))->pluck('ticket_number')->all());

        // Uji PSB stats endpoint
        $this->createPsbTask('TSK-LC-QA', [
            'status' => TaskStatus::PHASE_1_SUBMITTED,
            'phase_1_submitted_at' => now()->subMinutes(6),
            'phase_2_completed_at' => now()->subMinutes(4),
            'qa_submitted_at' => now()->subMinutes(4),
            'qa_deadline_at' => now()->addMinutes(11),
            'review_status' => 'pending_qa',
        ]);
        $this->createPsbTask('TSK-LC-ADM', [
            'status' => TaskStatus::PHASE_1_SUBMITTED,
            'phase_1_submitted_at' => now()->subMinutes(20),
            'phase_2_completed_at' => now()->subMinutes(18),
            'qa_submitted_at' => now()->subMinutes(18),
            'qa_deadline_at' => now()->subMinutes(3),
            'review_status' => 'pending_qa',
        ]);

        $psbStats = $this->actingAs($this->admin)->getJson('/api/provisionings/stats')->assertOk();
        $psbStats->assertJsonPath('data.qa_validation', 1)
            ->assertJsonPath('data.admin_approval', 1);
    }

    public function test_two_tier_qa_review_and_admin_rework_back_to_technician_with_sla_resume(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-26 10:00:00'));

        $complaint = $this->createComplaint('CMP-2TIER-01');
        $workflow = app(PhaseWorkflowService::class);
        $lifecycle = app(TicketLifecycleService::class);

        // 1. Teknisi menyelesaikan Tahap 1 -> belum masuk Tinjauan QA sampai absen Tahap 2 selesai
        $workflow->submitPhase1($complaint, $this->tech1, [
            'notes' => 'Splicing ulang konektor optik',
            'resolution_category' => ResolutionCategory::CABLE_BROKEN->value,
        ]);

        $complaint->refresh();
        $this->assertEquals(ComplaintStatus::PHASE_1_COMPLETED, $complaint->status);
        $this->assertEquals(TicketLifecycleService::STAGE_IN_PROGRESS, $lifecycle->classify($complaint)['lifecycle_stage']);

        // 2. Teknisi menyelesaikan absensi Tahap 2 -> otomatis masuk Tinjauan 1 QA/PIC + SLA dijeda
        $workflow->submitTicketAttendance($complaint, $this->tech1, [
            'latitude' => -7.9826,
            'longitude' => 112.6308,
            'accuracy' => 10,
            'target_lat' => -7.9826,
            'target_lng' => 112.6308,
            'radius_meters' => 50,
        ]);

        $complaint->refresh();
        $classAfterPhase2 = $lifecycle->classify($complaint);
        $this->assertEquals(TicketLifecycleService::STAGE_QA_REVIEW, $classAfterPhase2['lifecycle_stage']);
        $this->assertEquals('pending_qa', $complaint->review_status);
        $this->assertNotNull($complaint->qa_submitted_at);
        $this->assertNotNull($complaint->qa_deadline_at);
        $this->assertNotNull($complaint->sla_paused_at);
        $this->assertTrue($classAfterPhase2['is_sla_paused']);
        $this->assertEquals('validation', $classAfterPhase2['sla_pause_reason_type']);
        $this->assertFalse($classAfterPhase2['is_admin_finalized']);

        // SLA Monitor wajib melewatkan tiket yang sedang dijeda di antrean validasi
        Carbon::setTestNow(Carbon::parse('2026-11-26 10:05:00'));
        app(ComplaintSlaService::class)->checkAndReport($complaint);
        $this->assertFalse((bool) $complaint->fresh()->is_sla_breached);

        // Admin belum boleh finalisasi sebelum QA/PIC menyetujui
        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/solve")
            ->assertStatus(422);

        // 3. QA menyetujui dalam batas 15 menit -> pindah ke Tinjauan 2 Approval Admin
        $this->actingAs($this->qaUser)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/approve", [
                'note' => 'Redaman aman -18 dBm',
            ])
            ->assertOk();

        $complaint->refresh();
        $classAfterQa = $lifecycle->classify($complaint);
        $this->assertEquals(TicketLifecycleService::STAGE_ADMIN_APPROVAL, $classAfterQa['lifecycle_stage']);
        $this->assertEquals('admin_tier_2', $classAfterQa['review_tier']);
        $this->assertFalse($classAfterQa['is_admin_finalized']);

        // 4. Admin menolak approve & memilih Minta Ulang (Rework ke Teknisi) pada Tinjauan 2
        Carbon::setTestNow(Carbon::parse('2026-11-26 10:12:00'));
        $dueBeforeRework = $complaint->sla_resolve_due_at->copy();

        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/rework", [
                'reason' => 'Foto kabel sesudah masih buram dan belum terlihat label port ODP.',
            ])
            ->assertOk();

        $complaint->refresh();
        $classAfterRework = $lifecycle->classify($complaint);
        $this->assertEquals(ComplaintStatus::IN_PROGRESS, $complaint->status);
        $this->assertEquals('rework', $complaint->review_status);
        $this->assertEquals(TicketLifecycleService::STAGE_IN_PROGRESS, $classAfterRework['lifecycle_stage']);
        $this->assertTrue($classAfterRework['is_rework']);
        $this->assertNull($complaint->phase_2_completed_at);
        $this->assertNull($complaint->qa_submitted_at);
        $this->assertNull($complaint->qa_deadline_at);
        $this->assertNull($complaint->sla_paused_at);
        $this->assertGreaterThan(0, (int) $complaint->sla_paused_seconds);
        $this->assertTrue($complaint->sla_resolve_due_at->greaterThan($dueBeforeRework));

        // 5. Teknisi kerjakan ulang Tahap 1 + Tahap 2 -> QA Approve -> Admin Finalisasi Resmi -> Selesai (CLOSED)
        $workflow->submitPhase1($complaint, $this->tech1, [
            'notes' => 'Foto kabel dan label port diperbarui',
            'resolution_category' => ResolutionCategory::CABLE_BROKEN->value,
        ]);
        $workflow->submitTicketAttendance($complaint, $this->tech1, [
            'latitude' => -7.9826,
            'longitude' => 112.6308,
            'accuracy' => 10,
            'target_lat' => -7.9826,
            'target_lng' => 112.6308,
            'radius_meters' => 50,
        ]);

        $this->actingAs($this->qaUser)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/approve", [
                'note' => 'Sudah lengkap dan jelas',
            ])
            ->assertOk();

        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/solve")
            ->assertOk();

        $final = $complaint->fresh();
        $classFinal = $lifecycle->classify($final);
        $this->assertEquals(ComplaintStatus::CLOSED, $final->status);
        $this->assertNotNull($final->verified_at);
        $this->assertNotNull($final->closed_at);
        $this->assertEquals(TicketLifecycleService::STAGE_COMPLETED, $classFinal['lifecycle_stage']);
        $this->assertTrue($classFinal['is_admin_finalized']);
    }

    public function test_qa_timeout_over_15_minutes_moves_directly_to_admin_one_tier_with_rework_or_approve(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-26 11:00:00'));

        $complaint = $this->createComplaint('CMP-TIMEOUT-01', [
            'status' => ComplaintStatus::PHASE_1_COMPLETED,
            'phase_1_completed_at' => now()->subMinutes(2),
            'phase_2_completed_at' => now(),
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
            'sla_paused_at' => now(),
        ]);

        // Lewati 15 menit tanpa tindakan QA -> langsung masuk Approval Admin (1x tinjauan) tanpa perlu cron
        Carbon::setTestNow(Carbon::parse('2026-11-26 11:16:00'));

        $this->actingAs($this->admin)->getJson('/api/complaints/stats')
            ->assertOk()
            ->assertJsonPath('data.qa_review', 0)
            ->assertJsonPath('data.admin_approval', 1);

        $lifecycle = app(TicketLifecycleService::class);
        $classified = $lifecycle->classify($complaint->fresh());
        $this->assertEquals(TicketLifecycleService::STAGE_ADMIN_APPROVAL, $classified['lifecycle_stage']);
        $this->assertEquals('admin_direct_bypass', $classified['review_tier']);
        $this->assertTrue($classified['is_qa_expired']);

        // QA terkunci pada ketiga aksi (approve, rework, flag) -> 422
        $this->actingAs($this->qaUser)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/approve", ['note' => 'Telat'])
            ->assertStatus(422);
        $this->actingAs($this->qaUser)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/rework", ['reason' => 'Telat rework'])
            ->assertStatus(422);
        $this->actingAs($this->qaUser)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/flag", ['reason' => 'Telat flag'])
            ->assertStatus(422);

        // Admin tetap bebas memilih Minta Ulang (Rework ke Teknisi) pada tiket timeout >15 menit!
        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint->id}/review/rework", [
                'reason' => 'QA terlewat namun bukti belum valid, kembalikan ke teknisi.',
            ])
            ->assertOk();

        $afterRework = $complaint->fresh();
        $this->assertEquals(ComplaintStatus::IN_PROGRESS, $afterRework->status);
        $this->assertEquals('rework', $afterRework->review_status);
        $this->assertNull($afterRework->sla_paused_at);

        // Simulasikan tiket ke-2 yang masuk langsung ke Admin setelah timeout & langsung di-approve Admin (1x tinjauan)
        $complaint2 = $this->createComplaint('CMP-TIMEOUT-02', [
            'status' => ComplaintStatus::PHASE_1_COMPLETED,
            'phase_1_completed_at' => now()->subMinutes(20),
            'phase_2_completed_at' => now()->subMinutes(18),
            'qa_submitted_at' => now()->subMinutes(18),
            'qa_deadline_at' => now()->subMinutes(3),
            'review_status' => 'pending_qa',
            'sla_paused_at' => now()->subMinutes(18),
        ]);

        $this->actingAs($this->admin)
            ->postJson("/api/work-orders/complaint/{$complaint2->id}/solve")
            ->assertOk()
            ->assertJsonFragment(['success' => true]);

        $final2 = $complaint2->fresh();
        $this->assertEquals(ComplaintStatus::CLOSED, $final2->status);
        $this->assertTrue($final2->qa_bypassed_timeout);
        $this->assertEquals('expired_to_admin', $final2->review_status);
        $this->assertNotNull($final2->verified_at);
        $this->assertNotNull($final2->closed_at);
    }

    public function test_legacy_teknisi_phase_1_and_trigger_qa_do_not_prematurely_close_complaints(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-26 13:00:00'));
        Storage::fake('public');

        $complaint = $this->createComplaint('CMP-LEGACY-01');
        ComplaintAssignment::create([
            'complaint_id' => $complaint->id,
            'technician_id' => $this->tech1->id,
            'assigned_by_id' => $this->admin->id,
            'status' => 'in_progress',
            'assigned_at' => now()->subMinutes(20),
            'started_at' => now()->subMinutes(15),
        ]);

        $tinyPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

        $this->actingAs($this->tech1)
            ->post('/api/complaints/'.$complaint->id.'/phase-1', [
                'resolution_category' => ResolutionCategory::CABLE_BROKEN->value,
                'description' => 'Perbaikan sambungan kabel dropcore selesai dilakukan',
                'photos' => [UploadedFile::fake()->createWithContent('evidence.png', $tinyPng)],
            ], ['Accept' => 'application/json'])
            ->assertOk();

        $complaint->refresh();
        $lifecycle = app(TicketLifecycleService::class);
        $this->assertEquals(ComplaintStatus::PHASE_1_COMPLETED, $complaint->status);
        $this->assertFalse($lifecycle->isAdminFinalized($complaint));
        $this->assertEquals(TicketLifecycleService::STAGE_IN_PROGRESS, $lifecycle->classify($complaint)['lifecycle_stage']);

        // Lanjut submit Tahap 2 via endpoint legacy -> masuk Validasi QA/PIC + pause SLA
        $this->actingAs($this->tech1)
            ->post('/api/complaints/'.$complaint->id.'/phase-2-attendance', [
                'selfie_photo' => UploadedFile::fake()->createWithContent('selfie.png', $tinyPng),
                'latitude' => -7.9826,
                'longitude' => 112.6308,
                'accuracy' => 10,
            ], ['Accept' => 'application/json'])
            ->assertOk();

        $complaint->refresh();
        $this->assertEquals(ComplaintStatus::PHASE_1_COMPLETED, $complaint->status);
        $this->assertNotNull($complaint->qa_submitted_at);
        $this->assertNotNull($complaint->qa_deadline_at);
        $this->assertEquals('pending_qa', $complaint->review_status);
        $this->assertNotNull($complaint->sla_paused_at);
        $this->assertFalse($lifecycle->isAdminFinalized($complaint));
        $this->assertEquals(TicketLifecycleService::STAGE_QA_REVIEW, $lifecycle->classify($complaint)['lifecycle_stage']);

        // Uji endpoint fallback /trigger-qa mempertahankan status menunggu validasi QA + pause SLA
        $complaint2 = $this->createComplaint('CMP-TRIGGER-01', [
            'status' => ComplaintStatus::PHASE_1_COMPLETED,
            'phase_1_completed_at' => now()->subMinutes(3),
            'phase_2_completed_at' => now(),
        ]);

        $this->actingAs($this->tech1)
            ->postJson("/api/work-orders/complaint/{$complaint2->id}/trigger-qa")
            ->assertOk();

        $complaint2->refresh();
        $this->assertEquals(ComplaintStatus::PHASE_1_COMPLETED, $complaint2->status);
        $this->assertEquals('pending_qa', $complaint2->review_status);
        $this->assertNotNull($complaint2->sla_paused_at);
        $this->assertEquals(TicketLifecycleService::STAGE_QA_REVIEW, $lifecycle->classify($complaint2)['lifecycle_stage']);
    }
}
