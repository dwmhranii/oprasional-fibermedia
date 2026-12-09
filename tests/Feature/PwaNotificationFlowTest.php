<?php

namespace Tests\Feature;

use App\Enums\ComplaintStatus;
use App\Models\Complaint;
use App\Models\Customer;
use App\Models\DailyAttendance;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Modules\Dispatch\Services\DispatchService;
use App\Modules\Field\Services\PhaseWorkflowService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PwaNotificationFlowTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $qa;

    protected User $technician;

    protected User $sales;

    protected Team $team;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');

        $this->seed(RolesAndPermissionsSeeder::class);

        $this->admin = User::factory()->create(['status' => 'active', 'name' => 'Admin Operasional']);
        $this->admin->assignRole('Admin');

        $this->qa = User::factory()->create(['status' => 'active', 'name' => 'QA Officer']);
        $this->qa->assignRole('QA');

        $this->technician = User::factory()->create(['status' => 'active', 'name' => 'Teknisi 1 - Team A']);
        $this->technician->assignRole('Teknisi');

        $this->sales = User::factory()->create(['status' => 'active', 'name' => 'Sales Lapangan']);
        $this->sales->assignRole('Sales');

        $this->team = Team::create([
            'name' => 'Team A',
            'order_index' => 1,
            'is_active' => true,
        ]);

        TeamMember::create([
            'team_id' => $this->team->id,
            'user_id' => $this->technician->id,
            'joined_at' => now(),
        ]);

        DailyAttendance::create([
            'user_id' => $this->technician->id,
            'work_date' => now()->toDateString(),
            'status' => 'hadir',
            'check_in_at' => now(),
        ]);
    }

    public function test_dispatch_assign_creates_database_notification_for_technician(): void
    {
        $customer = Customer::create([
            'customer_code' => 'CUST-NOTIF-01',
            'name' => 'Pelanggan Uji Notif',
            'nik' => '3507123456780001',
            'phone' => '081234500001',
            'address' => 'Jl. Bululawang No. 1',
            'latitude' => -8.0820213,
            'longitude' => 112.6381638,
            'package' => 'Paket 20 Mbps',
            'status' => 'active',
        ]);

        $complaint = Complaint::create([
            'ticket_number' => 'CMP-NOTIF-001',
            'created_by_id' => $this->admin->id,
            'customer_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_phone' => $customer->phone,
            'customer_address' => $customer->address,
            'customer_lat' => -8.0820213,
            'customer_lng' => 112.6381638,
            'area' => 'Bululawang (Kabupaten Malang)',
            'category' => 'no_signal',
            'subject' => 'LOS Merah',
            'description' => 'Indikator LOS merah',
            'priority' => 'high',
            'status' => ComplaintStatus::OPEN->value,
        ]);

        $result = app(DispatchService::class)->assign($complaint, 'complaint', [
            'actor_id' => $this->admin->id,
        ]);

        $this->assertTrue($result['assigned']);

        $notif = $this->technician->notifications()->latest()->first();
        $this->assertNotNull($notif);
        $this->assertEquals('task_assigned', $notif->data['type']);
        $this->assertEquals('/pwa?tab=tugas', $notif->data['url']);
        $this->assertStringContainsString('CMP-NOTIF-001', $notif->data['message']);
    }

    public function test_qa_and_admin_workflow_reviews_send_database_notifications(): void
    {
        $complaint = Complaint::create([
            'ticket_number' => 'CMP-NOTIF-002',
            'created_by_id' => $this->admin->id,
            'customer_name' => 'Pelanggan Review',
            'customer_phone' => '081234500002',
            'customer_address' => 'Jl. Bululawang No. 2',
            'customer_lat' => -8.0820213,
            'customer_lng' => 112.6381638,
            'area' => 'Bululawang (Kabupaten Malang)',
            'category' => 'no_signal',
            'subject' => 'Koneksi Lambat',
            'description' => 'Redaman tinggi',
            'priority' => 'medium',
            'status' => ComplaintStatus::IN_PROGRESS->value,
            'assigned_team_id' => $this->team->id,
            'phase_1_completed_at' => now(),
            'phase_2_completed_at' => now(),
            'qa_submitted_at' => now(),
            'qa_deadline_at' => now()->addMinutes(15),
            'review_status' => 'pending_qa',
        ]);

        $workflow = app(PhaseWorkflowService::class);

        // 1. QA Approve
        $workflow->approveReview($complaint, $this->qa, 'Foto jelas');
        $qaNotif = $this->technician->notifications()->where('data->type', 'ticket_qa_approved')->first();
        $this->assertNotNull($qaNotif);
        $this->assertEquals('/pwa?tab=tugas', $qaNotif->data['url']);

        // 2. Admin Rework (TaskReworkNotification exists & persists)
        $workflow->reworkReview($complaint->fresh(), $this->admin, 'Foto redaman buram');
        $reworkNotif = $this->technician->notifications()->where('data->type', 'task_rework')->first();
        $this->assertNotNull($reworkNotif);
        $this->assertStringContainsString('Foto redaman buram', $reworkNotif->data['message']);
        $this->assertEquals('/pwa?tab=tugas', $reworkNotif->data['url']);
    }

    public function test_attendance_review_sends_notification_and_pwa_api_endpoints_work(): void
    {
        $attendance = DailyAttendance::create([
            'user_id' => $this->sales->id,
            'work_date' => now()->toDateString(),
            'status' => 'absen_lapangan',
            'check_in_at' => now(),
            'attendance_mode' => 'field',
            'review_status' => 'pending_review',
        ]);

        $reviewRes = $this->actingAs($this->admin, 'sanctum')
            ->postJson("/api/attendances/{$attendance->id}/review", [
                'action' => 'approve',
                'notes' => 'Lokasi sesuai area',
            ]);

        $reviewRes->assertStatus(200);

        $listRes = $this->actingAs($this->sales, 'sanctum')
            ->getJson('/api/notifications');

        $listRes->assertStatus(200)
            ->assertJsonPath('success', true);

        $items = $listRes->json('data.data');
        $this->assertCount(1, $items);
        $this->assertEquals('attendance_reviewed', $items[0]['data']['type']);
        $this->assertEquals('/pwa?tab=absensi', $items[0]['data']['url']);

        $notifId = $items[0]['id'];

        $this->actingAs($this->sales, 'sanctum')
            ->patchJson("/api/notifications/{$notifId}/read")
            ->assertStatus(200);

        $this->assertNotNull($this->sales->notifications()->find($notifId)->read_at);
    }
}
