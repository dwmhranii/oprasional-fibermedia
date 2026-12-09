<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserProfileAndSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_update_profile_name_and_phone(): void
    {
        $user = User::factory()->create([
            'name' => 'Nama Lama',
            'phone' => '081234567890',
            'status' => 'active',
        ]);

        Sanctum::actingAs($user, ['*']);

        $response = $this->putJson('/api/user/profile', [
            'name' => 'Nama Baru Petugas',
            'phone' => '089876543210',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'name' => 'Nama Baru Petugas',
                    'phone' => '089876543210',
                ],
            ]);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Nama Baru Petugas',
            'phone' => '089876543210',
        ]);
    }

    public function test_profile_update_validates_required_name(): void
    {
        $user = User::factory()->create(['status' => 'active']);
        Sanctum::actingAs($user, ['*']);

        $response = $this->putJson('/api/user/profile', [
            'name' => '',
            'phone' => '081234567890',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_user_can_change_password_with_valid_current_password(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('old_password123'),
            'status' => 'active',
        ]);

        Sanctum::actingAs($user, ['*']);

        $response = $this->putJson('/api/user/password', [
            'current_password' => 'old_password123',
            'new_password' => 'new_secret_pass123',
            'new_password_confirmation' => 'new_secret_pass123',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $user->refresh();
        $this->assertTrue(Hash::check('new_secret_pass123', $user->password));
    }

    public function test_change_password_fails_if_current_password_is_wrong(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('correct_pass123'),
            'status' => 'active',
        ]);

        Sanctum::actingAs($user, ['*']);

        $response = $this->putJson('/api/user/password', [
            'current_password' => 'wrong_password_attempt',
            'new_password' => 'new_secret_pass123',
            'new_password_confirmation' => 'new_secret_pass123',
        ]);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
            ]);

        $user->refresh();
        $this->assertTrue(Hash::check('correct_pass123', $user->password));
    }

    public function test_change_password_validates_minimum_length_and_confirmation(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('old_password123'),
            'status' => 'active',
        ]);

        Sanctum::actingAs($user, ['*']);

        // Test min 8 chars
        $responseShort = $this->putJson('/api/user/password', [
            'current_password' => 'old_password123',
            'new_password' => 'short',
            'new_password_confirmation' => 'short',
        ]);
        $responseShort->assertStatus(422)
            ->assertJsonValidationErrors(['new_password']);

        // Test confirmation mismatch
        $responseMismatch = $this->putJson('/api/user/password', [
            'current_password' => 'old_password123',
            'new_password' => 'pass12345678',
            'new_password_confirmation' => 'mismatch12345678',
        ]);
        $responseMismatch->assertStatus(422)
            ->assertJsonValidationErrors(['new_password']);
    }
}

