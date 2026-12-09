<?php

namespace Tests\Feature;

use App\Enums\ComplaintCategory;
use App\Enums\ComplaintPriority;
use App\Enums\ComplaintStatus;
use App\Models\Complaint;
use App\Models\Team;
use App\Models\User;
use App\Services\WorkOrderService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ComplaintListingAndAdminReviewTabTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected Team $team;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);

        $this->admin = User::factory()->create(['status' => 'active']);
        $this->admin->assignRole('Admin');

        $this->team = Team::create(['name' => 'Team Uji Review', 'order_index' => 1, 'is_active' => true]);
    }

    public function test_complaints_list_and_detail_succeed_with_assigned_team(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-LIST-001',
            'customer_name' => 'Pelanggan List',
            'customer_phone' => '081234567890',
            'customer_address' => 'Jl. List',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::IN_PROGRESS,
            'assigned_team_id' => $this->team->id,
            'assigned_at' => now(),
            'subject' => 'Uji List Komplain',
            'description' => 'Memastikan relasi assignedTeam tidak bentrok string',
            'created_by_id' => $this->admin->id,
        ]);

        $listRes = $this->actingAs($this->admin)->getJson('/api/complaints');
        $listRes->assertOk()
            ->assertJsonPath('data.0.ticket_number', 'CMP-LIST-001')
            ->assertJsonPath('data.0.assigned_team', 'Team Uji Review');

        $detailRes = $this->actingAs($this->admin)->getJson("/api/complaints/{$complaint->id}");
        $detailRes->assertOk()
            ->assertJsonPath('data.ticket_number', 'CMP-LIST-001')
            ->assertJsonPath('data.assigned_team', 'Team Uji Review');
    }

    public function test_admin_needs_review_tab_shows_finished_tickets_passed_qa_or_without_qa(): void
    {
        DB::table('dispatch_settings')->updateOrInsert(
            ['key' => 'qa_checking_enabled'],
            ['value' => json_encode(true), 'ticket_type' => null, 'updated_at' => now()]
        );

        // 1. Selesai teknisi, masih dalam timer QA 15 menit (belum lewat QA dan belum expired) -> belum masuk Perlu Ditinjau Admin
        $waitingQa = Complaint::create([
            'ticket_number' => 'CMP-QA-WAIT',
            'customer_name' => 'Menunggu QA',
            'customer_phone' => '081200000001',
            'customer_address' => 'Jl. 1',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::RESOLVED,
            'assigned_team_id' => $this->team->id,
            'phase_1_completed_at' => now()->subMinutes(10),
            'phase_2_completed_at' => now()->subMinutes(5),
            'qa_submitted_at' => now()->subMinutes(5),
            'qa_deadline_at' => now()->addMinutes(10),
            'review_status' => 'pending_qa',
            'subject' => 'Menunggu QA',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        // 2. Selesai teknisi & sudah disetujui QA -> masuk Perlu Ditinjau Admin
        $passedQa = Complaint::create([
            'ticket_number' => 'CMP-QA-PASS',
            'customer_name' => 'Lolos QA',
            'customer_phone' => '081200000002',
            'customer_address' => 'Jl. 2',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::RESOLVED,
            'assigned_team_id' => $this->team->id,
            'phase_1_completed_at' => now()->subMinutes(20),
            'phase_2_completed_at' => now()->subMinutes(10),
            'qa_submitted_at' => now()->subMinutes(10),
            'review_status' => 'approved',
            'reviewed_at' => now()->subMinutes(2),
            'subject' => 'Lolos QA',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        // 3. Selesai teknisi & waktu QA habis (tanpa QA / expired) -> masuk Perlu Ditinjau Admin
        $withoutQa = Complaint::create([
            'ticket_number' => 'CMP-QA-EXPIRED',
            'customer_name' => 'Tanpa QA',
            'customer_phone' => '081200000003',
            'customer_address' => 'Jl. 3',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::RESOLVED,
            'assigned_team_id' => $this->team->id,
            'phase_1_completed_at' => now()->subMinutes(30),
            'phase_2_completed_at' => now()->subMinutes(25),
            'qa_submitted_at' => now()->subMinutes(25),
            'qa_deadline_at' => now()->subMinutes(10),
            'review_status' => 'pending_qa',
            'subject' => 'Tanpa QA',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        // 4. Tiket belum selesai (in_progress / pending_customer / assigned) -> DILARANG masuk Perlu Ditinjau Admin
        $inProgress = Complaint::create([
            'ticket_number' => 'CMP-STILL-WORKING',
            'customer_name' => 'Masih Dikerjakan',
            'customer_phone' => '081200000004',
            'customer_address' => 'Jl. 4',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::MEDIUM,
            'status' => ComplaintStatus::IN_PROGRESS,
            'assigned_team_id' => $this->team->id,
            'review_status' => 'none',
            'subject' => 'Masih Dikerjakan',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        $pendingCustomer = Complaint::create([
            'ticket_number' => 'CMP-PENDING-CUST',
            'customer_name' => 'Menunggu Pelanggan',
            'customer_phone' => '081200000005',
            'customer_address' => 'Jl. 5',
            'area' => 'Malang',
            'category' => ComplaintCategory::NO_SIGNAL,
            'priority' => ComplaintPriority::HIGH,
            'status' => ComplaintStatus::PENDING_CUSTOMER,
            'assigned_team_id' => $this->team->id,
            'review_status' => 'none',
            'subject' => 'Menunggu Pelanggan',
            'description' => '-',
            'created_by_id' => $this->admin->id,
        ]);

        $svc = app(WorkOrderService::class);
        $reviewItems = $svc->getTechnicianWorkOrders($this->admin, ['tab' => 'needs_review']);

        $this->assertFalse($reviewItems->contains('ticket_number', $waitingQa->ticket_number));
        $this->assertFalse($reviewItems->contains('ticket_number', $inProgress->ticket_number));
        $this->assertFalse($reviewItems->contains('ticket_number', $pendingCustomer->ticket_number));
        $this->assertTrue($reviewItems->contains('ticket_number', $passedQa->ticket_number));
        $this->assertTrue($reviewItems->contains('ticket_number', $withoutQa->ticket_number));

        // Verifikasi juga via endpoint HTTP GET /api/work-orders?tab=needs_review
        $httpRes = $this->actingAs($this->admin)->getJson('/api/work-orders?tab=needs_review');
        $httpRes->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonPath('counts.all', 5)
            ->assertJsonPath('counts.needs_review', 2)
            ->assertJsonPath('counts.qa_review', 1)
            ->assertJsonPath('counts.admin_approval', 2)
            ->assertJsonPath('counts.pending_customer', 1)
            ->assertJsonPath('counts.in_progress', 1);

        $returnedNumbers = collect($httpRes->json('data'))->pluck('ticket_number')->all();
        $this->assertEqualsCanonicalizing(['CMP-QA-PASS', 'CMP-QA-EXPIRED'], $returnedNumbers);
    }
}
