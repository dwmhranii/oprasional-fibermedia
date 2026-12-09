<?php

namespace Tests\Feature\Complaint;

use App\Enums\ComplaintStatus;
use App\Models\Complaint;
use App\Models\Customer;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PreventDuplicateActiveTicketTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        Storage::fake('public');
        Storage::fake('private');
    }

    public function test_cannot_create_duplicate_complaint_while_customer_has_active_ticket(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('Admin/CS');
        Sanctum::actingAs($admin);

        $customer = Customer::create([
            'name' => 'Pelanggan Uji',
            'phone' => '081234567890',
            'customer_code' => 'CUST-0001',
            'address' => 'Jl. Merdeka No. 1',
            'status' => 'active',
        ]);

        $existing = Complaint::create([
            'ticket_number' => 'COMP-20261120-0001',
            'customer_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_phone' => $customer->phone,
            'customer_code' => $customer->customer_code,
            'customer_address' => 'Jl. Merdeka No. 1',
            'area' => 'Kepanjen (Kabupaten Malang)',
            'category' => 'no_signal',
            'priority' => 'medium',
            'subject' => 'Internet putus',
            'description' => 'Modem LOS merah',
            'status' => ComplaintStatus::IN_PROGRESS,
            'created_by_id' => $admin->id,
        ]);

        $payload = [
            'customer_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_phone' => $customer->phone,
            'customer_code' => $customer->customer_code,
            'customer_address' => 'Jl. Merdeka No. 1',
            'customer_lat' => -8.13,
            'customer_lng' => 112.57,
            'area' => 'Kepanjen (Kabupaten Malang)',
            'category' => 'no_signal',
            'priority' => 'high',
            'subject' => 'Tiket ganda',
            'description' => 'Mencoba buat tiket kedua saat masih aktif',
            'attachments' => [UploadedFile::fake()->create('bukti.jpg', 100, 'image/jpeg')],
        ];

        $res = $this->postJson('/api/complaints', $payload);
        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('has_duplicate', true)
            ->assertJsonPath('existing_ticket.ticket_number', 'COMP-20261120-0001');

        $this->assertSame(1, Complaint::where('customer_id', $customer->id)->count());

        // Setelah tiket lama ditutup (CLOSED), pembuatan tiket baru harus diperbolehkan
        $existing->update(['status' => ComplaintStatus::CLOSED]);

        $resAfterClose = $this->postJson('/api/complaints', $payload);
        $resAfterClose->assertStatus(201);
        $this->assertSame(2, Complaint::where('customer_id', $customer->id)->count());
    }
}
