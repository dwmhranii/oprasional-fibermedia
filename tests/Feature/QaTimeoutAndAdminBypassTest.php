<?php

namespace Tests\Feature;

use App\Enums\ComplaintCategory;
use App\Enums\ComplaintPriority;
use App\Enums\ComplaintStatus;
use App\Enums\TaskStatus;
use App\Models\Complaint;
use App\Models\Customer;
use App\Models\Provisioning;
use App\Models\Submission;
use App\Models\Task;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Modules\Field\Services\PhaseWorkflowService;
use App\Services\ComplaintService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class QaTimeoutAndAdminBypassTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $superadmin;

    protected User $qaUser;

    protected User $technician;

    protected Team $team;

    protected PhaseWorkflowService $workflowService;

    protected ComplaintService $complaintService;

    protected function setUp(): void
    {
        parent::setUp();

        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'Superadmin', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'Teknisi', 'guard_name' => 'web']);
        Role::firstOrCreate(['name' => 'QA', 'guard_name' => 'web']);

        $permReview = Permission::firstOrCreate(['name' => 'tickets.review', 'guard_name' => 'web']);
        $permComplaintReview = Permission::firstOrCreate(['name' => 'complaints.review', 'guard_name' => 'web']);
        $permWoView = Permission::firstOrCreate(['name' => 'workorders.view', 'guard_name' => 'web']);

        $roleAdmin = Role::where('name', 'Admin')->first();
        $roleAdmin->givePermissionTo([$permReview, $permComplaintReview, $permWoView]);

        $roleQa = Role::where('name', 'QA')->first();
        $roleQa->givePermissionTo([$permReview, $permComplaintReview]);

        $this->admin = User::factory()->create(['name' => 'Admin Test', 'status' => 'active']);
        $this->admin->assignRole('Admin');

        $this->superadmin = User::factory()->create(['name' => 'Super Admin Test', 'status' => 'active']);
        $this->superadmin->assignRole('Superadmin');

        $this->qaUser = User::factory()->create(['name' => 'QA Officer Test', 'status' => 'active']);
        $this->qaUser->assignRole('QA');

        $this->team = Team::create(['name' => 'Tim Bravo', 'order_index' => 1, 'is_active' => true]);

        $this->technician = User::factory()->create(['name' => 'Teknisi Bravo', 'status' => 'active', 'team' => 'Tim Bravo']);
        $this->technician->assignRole('Teknisi');
        TeamMember::firstOrCreate(['team_id' => $this->team->id, 'user_id' => $this->technician->id], ['joined_at' => now()]);

        $this->workflowService = app(PhaseWorkflowService::class);
        $this->complaintService = app(ComplaintService::class);
    }

    protected function createPsbTask(string $number = 'TSK-QA-01', TaskStatus $status = TaskStatus::IN_PROGRESS, array $attributes = []): Task
    {
        $submission = Submission::factory()->create([
            'customer_name' => 'Pelanggan PSB Test',
            'lat' => -7.9826,
            'lng' => 112.6308,
            'status' => 'approved',
        ]);

        $provisioning = Provisioning::create([
            'provisioning_number' => 'PRV-'.uniqid(),
            'submission_id' => $submission->id,
            'admin_id' => $this->admin->id,
            'status' => 'ready',
        ]);

        return Task::create(array_merge([
            'task_number' => $number,
            'provisioning_id' => $provisioning->id,
            'assigned_team_id' => $this->team->id,
            'assigned_team' => $this->team->name,
            'teknisi_id' => $this->technician->id,
            'status' => $status,
            'scheduled_date' => now()->toDateString(),
        ], $attributes));
    }

    public function test_qa_deadline_and_status_initialized_on_psb_submission(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $task = $this->createPsbTask('TSK-QA-01', TaskStatus::IN_PROGRESS);

        $this->actingAs($this->technician);

        // Submit Phase 1 -> belum masuk QA sebelum Phase 2 absensi tim selesai
        $this->workflowService->submitPhase1($task, $this->technician, [
            'latitude' => -7.9826,
            'longitude' => 112.6308,
            'optical_power_dbm' => -18.5,
            'checklist' => ['ont_powered' => true],
            'customer_signature' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        ]);

        $task->refresh();
        $this->assertNull($task->qa_submitted_at);

        // Submit Phase 2 attendance -> baru memulai timer QA 15 menit
        $this->workflowService->submitTicketAttendance($task, $this->technician, [
            'latitude' => -7.9826,
            'longitude' => 112.6308,
            'accuracy' => 10,
            'target_lat' => -7.9826,
            'target_lng' => 112.6308,
            'radius_meters' => 50,
        ]);

        $task->refresh();

        $this->assertNotNull($task->qa_submitted_at);
        $this->assertNotNull($task->qa_deadline_at);
        $this->assertEquals('2026-11-11 10:15:00', $task->qa_deadline_at->format('Y-m-d H:i:s'));
        $this->assertFalse($task->qa_bypassed_timeout);
        $this->assertEquals('pending_qa', $task->review_status);
        $this->assertFalse($task->isQaExpired());
    }

    public function test_qa_approval_allowed_within_15_minutes(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $task = $this->createPsbTask('TSK-QA-02', TaskStatus::PHASE_1_SUBMITTED, [
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
        ]);

        // Maju 5 menit (masih dalam jendela 15 menit)
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:05:00'));

        $response = $this->actingAs($this->qaUser)->postJson("/api/work-orders/psb/{$task->id}/review/approve", [
            'note' => 'Hasil pengecekan bagus',
        ]);

        $response->assertOk();
        $response->assertJson(['success' => true]);

        $task->refresh();
        $this->assertEquals('approved', $task->review_status);
        $this->assertEquals($this->qaUser->id, $task->reviewed_by);
    }

    public function test_qa_approval_and_rework_blocked_after_15_minutes(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $task = $this->createPsbTask('TSK-QA-03', TaskStatus::PHASE_1_SUBMITTED, [
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
        ]);

        // Maju 11 menit (sudah kedaluwarsa)
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:16:00'));

        $this->assertTrue($task->isQaExpired());

        // QA mencoba menyetujui -> 422
        $responseApprove = $this->actingAs($this->qaUser)->postJson("/api/work-orders/psb/{$task->id}/review/approve", [
            'note' => 'Setuju',
        ]);
        $responseApprove->assertStatus(422);
        $responseApprove->assertJsonFragment([
            'success' => false,
            'message' => 'Batas waktu pengecekan QA (15 menit) telah habis. Akses validasi QA ditutup dan tiket dialihkan langsung ke Tinjauan Admin.',
        ]);

        // QA mencoba rework -> 422
        $responseRework = $this->actingAs($this->qaUser)->postJson("/api/work-orders/psb/{$task->id}/review/rework", [
            'reason' => 'Foto OPM buram',
        ]);
        $responseRework->assertStatus(422);
        $responseRework->assertJsonFragment([
            'success' => false,
            'message' => 'Batas waktu pengecekan QA (15 menit) telah habis. Akses validasi QA ditutup dan tiket dialihkan langsung ke Tinjauan Admin.',
        ]);
    }

    public function test_admin_blocked_from_solving_within_15_minutes_without_qa_approval(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $task = $this->createPsbTask('TSK-QA-04', TaskStatus::PHASE_1_SUBMITTED, [
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
        ]);

        // Admin reguler mencoba menyelesaikan saat masih 3 menit berjalan
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:03:00'));

        $response = $this->actingAs($this->admin)->postJson("/api/work-orders/psb/{$task->id}/solve");

        $response->assertStatus(422);
        $response->assertJsonFragment([
            'success' => false,
            'message' => 'Pekerjaan tiket ini belum divalidasi oleh QA/PIC. Wajib divalidasi oleh QA terlebih dahulu sebelum diselesaikan oleh Admin.',
        ]);
    }

    public function test_admin_allowed_to_solve_after_15_minutes_with_bypassed_flag(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $task = $this->createPsbTask('TSK-QA-05', TaskStatus::PHASE_1_SUBMITTED, [
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
        ]);

        // Maju 12 menit (melewati 15 menit)
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:17:00'));

        $this->assertTrue($task->isQaExpired());

        $response = $this->actingAs($this->admin)->postJson("/api/work-orders/psb/{$task->id}/solve");

        $response->assertOk();
        $response->assertJson([
            'success' => true,
            'message' => 'Tiket resmi diselesaikan oleh Admin tanpa approval PIC (batas waktu 15 menit telah terlampaui).',
        ]);

        $task->refresh();
        $this->assertTrue($task->qa_bypassed_timeout);
        $this->assertEquals(TaskStatus::COMPLETED, $task->status);
        $this->assertStringContainsString('Tanpa Approval PIC', (string) $task->completion_notes);
    }

    public function test_complaint_verify_and_close_allows_bypass_after_15_minutes(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $customer = Customer::create([
            'customer_code' => 'CUST-TEST-001',
            'name' => 'Pelanggan Gangguan Test',
            'phone' => '081234567890',
            'address' => 'Jl. Ijen No. 12',
            'status' => 'active',
        ]);

        $complaint = Complaint::create([
            'ticket_number' => 'CMP-QA-01',
            'customer_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_phone' => $customer->phone,
            'customer_address' => $customer->address,
            'area' => 'Klojen',
            'category' => ComplaintCategory::NO_SIGNAL,
            'subject' => 'LOS Merah',
            'description' => 'Lampu indikator modem LOS berkedip merah',
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::RESOLVED,
            'phase_1_completed_at' => now(),
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
            'created_by_id' => $this->admin->id,
        ]);

        // Coba tutup saat baru 5 menit -> gagal
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:05:00'));
        $failed = false;
        try {
            $this->complaintService->verifyAndClose($complaint, ['notes' => 'Tutup WO'], $this->admin);
        } catch (\DomainException $e) {
            $failed = true;
            $this->assertStringContainsString('belum divalidasi oleh QA/PIC', $e->getMessage());
        }
        $this->assertTrue($failed);

        // Maju ke 12 menit -> berhasil diselesaikan dengan bypass QA!
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:17:00'));
        $closed = $this->complaintService->verifyAndClose($complaint, [], $this->admin);

        $this->assertEquals(ComplaintStatus::CLOSED, $closed->status);
        $this->assertTrue($closed->qa_bypassed_timeout);
        $this->assertEquals('expired_to_admin', $closed->review_status);
        $this->assertStringContainsString('tanpa approval PIC', (string) $closed->verified_notes);
    }

    public function test_artisan_check_timeout_command_updates_expired_tickets(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-11 10:00:00'));

        $task = $this->createPsbTask('TSK-QA-CMD', TaskStatus::PHASE_1_SUBMITTED, [
            'qa_submitted_at' => now()->subMinutes(15),
            'qa_deadline_at' => now()->subMinutes(5),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
        ]);

        $complaint = Complaint::create([
            'ticket_number' => 'CMP-QA-CMD',
            'customer_name' => 'Pelanggan CMD',
            'customer_phone' => '08111222333',
            'customer_address' => 'Jl. Soekarno Hatta',
            'area' => 'Lowokwaru',
            'category' => ComplaintCategory::NO_SIGNAL,
            'subject' => 'LOS Merah CMD',
            'description' => 'Lampu modem indikator LOS berkedip merah',
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::IN_PROGRESS,
            'qa_submitted_at' => now()->subMinutes(20),
            'qa_deadline_at' => now()->subMinutes(10),
            'qa_bypassed_timeout' => false,
            'review_status' => 'pending_qa',
            'created_by_id' => $this->admin->id,
        ]);

        $this->artisan('qa:check-timeout')
            ->expectsOutput('Berhasil memproses 2 tiket dengan batas waktu validasi QA kedaluwarsa.')
            ->assertExitCode(0);

        $task->refresh();
        $complaint->refresh();

        $this->assertTrue($task->qa_bypassed_timeout);
        $this->assertEquals('expired_to_admin', $task->review_status);

        $this->assertTrue($complaint->qa_bypassed_timeout);
        $this->assertEquals('expired_to_admin', $complaint->review_status);
    }
}
