<?php

namespace Tests\Feature;

use App\Models\Provisioning;
use App\Models\Submission;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class WorkOrderDetailNumericIdTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_work_order_by_numeric_id_and_prefixed_id(): void
    {
        Role::firstOrCreate(['name' => 'Admin', 'guard_name' => 'web']);
        \Spatie\Permission\Models\Permission::firstOrCreate(['name' => 'workorders.view', 'guard_name' => 'web']);
        \Spatie\Permission\Models\Permission::firstOrCreate(['name' => 'psb.view', 'guard_name' => 'web']);

        $admin = User::factory()->create(['name' => 'Admin Test WO']);
        $admin->assignRole('Admin');
        $admin->givePermissionTo('workorders.view');
        $admin->givePermissionTo('psb.view');

        $submission = Submission::create([
            'submission_number' => 'SUB-WO-001',
            'user_id' => $admin->id,
            'sales_id' => $admin->id,
            'customer_name' => 'Pelanggan Uji WO',
            'nik' => '3579012345678910',
            'phone' => '081234567810',
            'address' => 'Jl. Ijen No. 12, Malang',
            'package_name' => 'Home 30 Mbps',
            'package_speed' => '30',
            'package_price' => 200000,
            'total_price' => 200000,
            'status' => 'approved',
        ]);

        $provisioning = Provisioning::create([
            'submission_id' => $submission->id,
            'admin_id' => $admin->id,
            'provisioning_number' => 'PRV-WO-001',
            'status' => 'ready',
        ]);

        $task = Task::create([
            'provisioning_id' => $provisioning->id,
            'task_number' => 'TSK-20261112-WO01',
            'scheduled_date' => now()->toDateString(),
            'status' => 'unassigned',
            'assigned_by' => $admin->id,
        ]);

        // 1. Test GET /api/work-orders/{id} with plain numeric ID
        $response = $this->actingAs($admin)->getJson("/api/work-orders/{$task->id}");
        $response->assertStatus(200);
        $response->assertJson([
            'success' => true,
            'type' => 'psb',
            'data' => [
                'id' => $task->id,
                'task_number' => 'TSK-20261112-WO01',
            ],
        ]);

        // 2. Test GET /api/work-orders/{id} with WO-TSK- prefix
        $responsePrefixed = $this->actingAs($admin)->getJson("/api/work-orders/WO-TSK-{$task->id}");
        $responsePrefixed->assertStatus(200);
        $responsePrefixed->assertJson([
            'success' => true,
            'type' => 'psb',
        ]);

        // 3. Test GET /api/tasks/{task}
        $responseTask = $this->actingAs($admin)->getJson("/api/tasks/{$task->id}");
        $responseTask->assertStatus(200);

        // 4. Test GET /api/teknisi/tasks/{task}
        $responseTeknisiTask = $this->actingAs($admin)->getJson("/api/teknisi/tasks/{$task->id}");
        $responseTeknisiTask->assertStatus(200);

        // 5. Test GET /api/provisionings has assigned_team info
        $responseProv = $this->actingAs($admin)->getJson("/api/provisionings");
        $responseProv->assertStatus(200);
        $responseProv->assertJsonFragment([
            'task_id' => $task->id,
            'task_number' => 'TSK-20261112-WO01',
        ]);
    }
}
