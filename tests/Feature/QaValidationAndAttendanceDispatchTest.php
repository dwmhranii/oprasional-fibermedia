<?php

namespace Tests\Feature;

use App\Enums\ComplaintCategory;
use App\Enums\ComplaintStatus;
use App\Enums\TaskStatus;
use App\Models\Complaint;
use App\Models\Customer;
use App\Models\DailyAttendance;
use App\Models\OfficeLocation;
use App\Models\Provisioning;
use App\Models\Submission;
use App\Models\Task;
use App\Models\Team;
use App\Models\User;
use App\Modules\Dispatch\Services\DispatchService;
use App\Modules\Field\Services\PhaseWorkflowService;
use App\Services\ComplaintAssignmentService;
use Carbon\Carbon;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class QaValidationAndAttendanceDispatchTest extends TestCase
{
    use RefreshDatabase;

    protected User $superadmin;
    protected User $admin;
    protected User $qa;
    protected User $tech1;
    protected User $tech2;
    protected User $tech3;
    protected Team $teamA;
    protected Team $teamB;
    protected OfficeLocation $office;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);

        $this->superadmin = User::factory()->create(['name' => 'Super Admin', 'status' => 'active']);
        $this->superadmin->assignRole('Superadmin');

        $this->admin = User::factory()->create(['name' => 'Admin Officer', 'status' => 'active']);
        $this->admin->assignRole('Admin');

        $this->qa = User::factory()->create(['name' => 'QA Specialist', 'status' => 'active']);
        $this->qa->assignRole('QA/PIC');

        $this->teamA = Team::create(['name' => 'Team Alpha', 'order_index' => 1, 'is_active' => true]);
        $this->teamB = Team::create(['name' => 'Team Beta', 'order_index' => 2, 'is_active' => true]);

        $this->tech1 = User::factory()->create(['name' => 'Teknisi A1', 'status' => 'active', 'team' => 'Team Alpha']);
        $this->tech1->assignRole('Teknisi');

        $this->tech2 = User::factory()->create(['name' => 'Teknisi A2', 'status' => 'active', 'team' => 'Team Alpha']);
        $this->tech2->assignRole('Teknisi');

        $this->tech3 = User::factory()->create(['name' => 'Teknisi B1', 'status' => 'active', 'team' => 'Team Beta']);
        $this->tech3->assignRole('Teknisi');

        $this->office = OfficeLocation::create([
            'name' => 'Kantor Pusat',
            'latitude' => -7.9826,
            'longitude' => 112.6308,
            'radius_meters' => 100,
            'is_active' => true,
        ]);
    }

    /**
     * 1. Role QA dan QA/PIC terdaftar di sistem dengan izin lengkap.
     */
    public function test_qa_roles_exist_and_have_correct_permissions(): void
    {
        $this->assertTrue(Role::where('name', 'QA')->exists());
        $this->assertTrue(Role::where('name', 'QA/PIC')->exists());

        $qaUser = $this->qa;
        $this->assertTrue($qaUser->can('complaints.view'));
        $this->assertTrue($qaUser->can('complaints.review'));
        $this->assertTrue($qaUser->can('workorders.view'));
        $this->assertTrue($qaUser->can('tickets.review'));
        $this->assertTrue($qaUser->can('dashboard.view'));
    }

    /**
     * 2. Round-Robin hanya memilih tim yang teknisinya sudah absen hari ini.
     * Jika Tim A belum absen, tiket dialihkan ke Tim B yang sudah absen.
     */
    public function test_round_robin_strictly_selects_team_with_attendances(): void
    {
        $today = Carbon::today()->toDateString();
        $dispatchService = app(DispatchService::class);

        // Hanya teknisi Team Beta yang absen hari ini
        DailyAttendance::create([
            'user_id' => $this->tech3->id,
            'work_date' => $today,
            'status' => 'hadir',
            'check_in_at' => Carbon::now()->subHours(2),
            'check_out_at' => null,
            'office_location_id' => $this->office->id,
            'check_in_lat' => -7.9826,
            'check_in_lng' => 112.6308,
        ]);

        $complaint = Complaint::create([
            'ticket_number' => 'CMP-ATTEND-01',
            'customer_name' => 'Budi Santoso',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. Merdeka No. 10',
            'area' => 'Bululawang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'subject' => 'Internet Mati Total',
            'description' => 'Lampu PON merah',
            'status' => ComplaintStatus::OPEN,
            'priority' => 'high',
            'created_by_id' => $this->admin->id,
        ]);

        $result = $dispatchService->assign($complaint, 'complaint');

        $this->assertTrue($result['assigned']);
        // Tim Alpha dilewati karena tidak ada personil yang absen; tiket jatuh ke Tim Beta!
        $this->assertEquals($this->teamB->id, $complaint->fresh()->assigned_team_id);
        $this->assertEquals($this->tech3->id, $complaint->fresh()->currentAssignment->technician_id);
    }

    /**
     * 3. Endpoint available teams mengembalikan keterangan absensi harian personil.
     */
    public function test_available_teams_returns_attendance_details(): void
    {
        $today = Carbon::today()->toDateString();
        $assignmentService = app(ComplaintAssignmentService::class);

        // Tech 1 hadir jam 07:30
        DailyAttendance::create([
            'user_id' => $this->tech1->id,
            'work_date' => $today,
            'status' => 'hadir',
            'check_in_at' => Carbon::parse($today.' 07:30:00'),
            'check_out_at' => null,
            'office_location_id' => $this->office->id,
            'check_in_lat' => -7.9826,
            'check_in_lng' => 112.6308,
        ]);

        $availableTeams = $assignmentService->getAvailableTeams();

        $teamAData = collect($availableTeams)->firstWhere('name', 'Team Alpha');
        $this->assertNotNull($teamAData);
        $this->assertTrue($teamAData['is_attended_today']);
        $this->assertEquals(1, $teamAData['attended_members_count']);

        $tech1Data = collect($teamAData['technicians'])->firstWhere('id', $this->tech1->id);
        $this->assertTrue($tech1Data['has_checked_in']);
        $this->assertEquals('hadir', $tech1Data['attendance_status']);
        $this->assertStringContainsString('07:30', $tech1Data['check_in_time']);

        $tech2Data = collect($teamAData['technicians'])->firstWhere('id', $this->tech2->id);
        $this->assertFalse($tech2Data['has_checked_in']);
        $this->assertEquals('belum_absen', $tech2Data['attendance_status']);

        // Team Beta belum ada yang absen
        $teamBData = collect($availableTeams)->firstWhere('name', 'Team Beta');
        $this->assertFalse($teamBData['is_attended_today']);
        $this->assertEquals(0, $teamBData['attended_members_count']);
    }

    /**
     * 4. Alur Validasi QA:
     * Teknisi selesai pengerjaan -> review_status = 'pending_qa'
     * Admin mencoba menyelesaikan SEBELUM QA validasi -> DITOLAK (422)
     * QA menyetujui -> review_status = 'approved'
     * Admin menyelesaikan -> SUKSES (RESOLVED / COMPLETED)
     */
    public function test_qa_validation_required_before_admin_solve(): void
    {
        $workflow = app(PhaseWorkflowService::class);

        $complaint = Complaint::create([
            'ticket_number' => 'CMP-QA-VAL-01',
            'customer_name' => 'Siti Rahma',
            'customer_phone' => '081298765432',
            'customer_address' => 'Jl. Flamboyan No. 5',
            'area' => 'Bululawang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'subject' => 'Redaman Drop Core Tinggi',
            'description' => 'Redaman -32 dBm',
            'status' => ComplaintStatus::IN_PROGRESS,
            'priority' => 'medium',
            'created_by_id' => $this->admin->id,
            'assigned_team_id' => $this->teamA->id,
            'assigned_team' => $this->teamA->name,
        ]);

        // 1. Teknisi submit Fase 1
        $workflow->submitPhase1($complaint, $this->tech1, [
            'notes' => 'Penyambungan ulang drop core selesai.',
            'resolution_category' => 'cable_broken',
        ]);
        $this->assertEquals(ComplaintStatus::PHASE_1_COMPLETED, $complaint->fresh()->status);

        // 2. Teknisi submit Fase 2
        $workflow->submitTicketAttendance($complaint, $this->tech1, [
            'latitude' => -7.9826,
            'longitude' => 112.6308,
            'accuracy' => 10,
            'target_lat' => -7.9826,
            'target_lng' => 112.6308,
            'radius_meters' => 50,
        ]);

        // Tiket sekarang sudah lengkap pengerjaan lapangannya, tapi BELUM solved
        $freshComplaint = $complaint->fresh();
        $this->assertEquals(ComplaintStatus::PHASE_1_COMPLETED, $freshComplaint->status);
        $this->assertNotNull($freshComplaint->phase_2_completed_at);

        // 3. Admin mencoba menyelesaikan secara langsung SEBELUM QA approve -> DITOLAK (422)
        $resBeforeQa = $this->actingAs($this->admin)->postJson("/api/work-orders/complaint/{$complaint->id}/solve");
        $resBeforeQa->assertStatus(422);
        $resBeforeQa->assertJsonFragment([
            'message' => 'Pekerjaan tiket ini belum divalidasi oleh QA/PIC. Wajib divalidasi oleh QA terlebih dahulu sebelum diselesaikan oleh Admin.',
        ]);

        // 4. QA melakukan validasi dan menyetujui hasil pekerjaan teknisi
        $resQaApprove = $this->actingAs($this->qa)->postJson("/api/work-orders/complaint/{$complaint->id}/review/approve", [
            'note' => 'Redaman sudah dicek -19 dBm, foto sebelum dan sesudah jelas.',
        ]);
        $resQaApprove->assertStatus(200);

        $afterQaComplaint = $complaint->fresh();
        $this->assertEquals('approved', $afterQaComplaint->review_status);
        $this->assertEquals($this->qa->id, $afterQaComplaint->reviewed_by);

        // 5. Admin sekarang menyelesaikan tiket secara resmi (Solved) -> SUKSES
        $resAdminSolve = $this->actingAs($this->admin)->postJson("/api/work-orders/complaint/{$complaint->id}/solve");
        $resAdminSolve->assertStatus(200);

        $solvedComplaint = $complaint->fresh();
        $this->assertEquals(ComplaintStatus::CLOSED, $solvedComplaint->status);
        $this->assertNotNull($solvedComplaint->verified_at);
        $this->assertNotNull($solvedComplaint->closed_at);
        $this->assertNotNull($solvedComplaint->resolved_at);
    }
}
