<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\TestCase;

class IdleSessionTimeoutTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RolesAndPermissionsSeeder::class);
    }

    public function test_login_issues_two_hour_idle_token_for_admin_and_pwa(): void
    {
        Carbon::setTestNow('2026-11-25 10:00:00');

        $admin = User::factory()->create([
            'status' => 'active',
            'password' => bcrypt('password123'),
        ]);
        $admin->assignRole('Superadmin');

        $adminLogin = $this->postJson('/api/auth/login', [
            'login' => $admin->email,
            'password' => 'password123',
        ]);

        $adminLogin->assertOk()
            ->assertJsonPath('data.idle_timeout_minutes', 120);

        $adminToken = PersonalAccessToken::latest('id')->first();
        $this->assertNotNull($adminToken);
        $this->assertEquals(120, now()->diffInMinutes($adminToken->expires_at));

        $tech = User::factory()->create([
            'status' => 'active',
            'password' => bcrypt('password123'),
        ]);
        $tech->assignRole('Teknisi');

        $pwaLogin = $this->postJson('/api/auth/login', [
            'login' => $tech->email,
            'password' => 'password123',
            'client_type' => 'pwa',
            'device_uuid' => 'DEV-IDLE-TEST-01',
        ]);

        $pwaLogin->assertOk()
            ->assertJsonPath('data.idle_timeout_minutes', 120);

        $pwaToken = PersonalAccessToken::latest('id')->first();
        $this->assertEquals(120, now()->diffInMinutes($pwaToken->expires_at));
    }

    public function test_token_expires_after_two_hours_without_heartbeat_and_heartbeat_extends_expiry(): void
    {
        Carbon::setTestNow('2026-11-25 10:00:00');

        $user = User::factory()->create([
            'status' => 'active',
            'password' => bcrypt('password123'),
        ]);
        $user->assignRole('Admin');

        $login = $this->postJson('/api/auth/login', [
            'login' => $user->email,
            'password' => 'password123',
        ])->assertOk();

        $token = $login->json('data.access_token');

        // Saat 1 jam 50 menit aktif: kirim heartbeat memperpanjang masa aktif 2 jam lagi
        Carbon::setTestNow('2026-11-25 11:50:00');
        $this->withToken($token)
            ->postJson('/api/auth/heartbeat')
            ->assertOk()
            ->assertJsonPath('data.idle_timeout_minutes', 120);

        // Setelah 1 jam sejak heartbeat terakhir (total 2j 50m sejak login), token masih valid
        Carbon::setTestNow('2026-11-25 12:50:00');
        auth('sanctum')->forgetUser();
        $this->withToken($token)->getJson('/api/auth/me')->assertOk();

        // Setelah 2 jam penuh tanpa heartbeat (13:50:01), token otomatis kedaluwarsa (401)
        Carbon::setTestNow('2026-11-25 13:50:01');
        auth('sanctum')->forgetUser();
        $this->withToken($token)->getJson('/api/auth/me')->assertStatus(401);
    }

    public function test_logout_revokes_active_token(): void
    {
        $user = User::factory()->create([
            'status' => 'active',
            'password' => bcrypt('password123'),
        ]);
        $user->assignRole('Admin');

        $login = $this->postJson('/api/auth/login', [
            'login' => $user->email,
            'password' => 'password123',
        ])->assertOk();

        $token = $login->json('data.access_token');

        $this->withToken($token)->postJson('/api/logout')->assertOk();

        auth('sanctum')->forgetUser();
        $this->withToken($token)->getJson('/api/auth/me')->assertStatus(401);
    }
}
