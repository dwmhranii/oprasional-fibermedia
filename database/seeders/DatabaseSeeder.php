<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RolesAndPermissionsSeeder::class,
            OperationSeeder::class,
        ]);

        // Create Test Users (Hanya tetapkan role awal jika pengguna belum memiliki role)
        $superadmin = User::firstOrCreate([
            'email' => 'superadmin@example.com',
        ], [
            'name' => 'Super Admin',
            'password' => bcrypt('password'),
            'phone' => '081200000001',
            'status' => 'active',
        ]);
        if (! $superadmin->roles()->exists()) {
            $superadmin->assignRole('superadmin');
            $superadmin->assignRole('Superadmin');
        }

        $admin = User::firstOrCreate([
            'email' => 'admin@example.com',
        ], [
            'name' => 'Admin System',
            'password' => bcrypt('password'),
            'phone' => '081200000002',
            'status' => 'active',
        ]);
        if (! $admin->roles()->exists()) {
            $admin->assignRole('Admin/CS');
            $admin->assignRole('Admin');
        }

        $noc = User::firstOrCreate([
            'email' => 'noc@example.com',
        ], [
            'name' => 'NOC Dispatcher',
            'password' => bcrypt('password'),
            'phone' => '081200000004',
            'status' => 'active',
        ]);
        if (! $noc->roles()->exists()) {
            $noc->assignRole('NOC/Dispatcher');
            $noc->assignRole('NOC');
        }

        $sales = User::firstOrCreate([
            'email' => 'sales@example.com',
        ], [
            'name' => 'Sales Person',
            'password' => bcrypt('password'),
            'phone' => '081200000003',
            'status' => 'active',
        ]);
        if (! $sales->roles()->exists()) {
            $sales->assignRole('Sales');
        }

        $collector = User::firstOrCreate([
            'email' => 'collector@example.com',
        ], [
            'name' => 'Field Collector',
            'password' => bcrypt('password'),
            'phone' => '081200000005',
            'status' => 'active',
        ]);
        if (! $collector->roles()->exists()) {
            $collector->assignRole('Collector');
        }

        $qa = User::firstOrCreate([
            'email' => 'qa@example.com',
        ], [
            'name' => 'QA Officer',
            'password' => bcrypt('password'),
            'phone' => '081200000006',
            'status' => 'active',
        ]);
        if (! $qa->roles()->exists()) {
            $qa->assignRole('QA/PIC');
            $qa->assignRole('QA');
        }

        // Removed legacy Teknisi Field, replaced by the new array below.

        // New Technician Seed Expansion
        $newTechnicians = [
            ['name' => 'Teknisi 1 - Team A', 'email' => 'teknisi.a1@fibermedia.test', 'team' => 'Team A', 'phone' => '081200000101'],
            ['name' => 'Teknisi 2 - Team A', 'email' => 'teknisi.a2@fibermedia.test', 'team' => 'Team A', 'phone' => '081200000102'],
            ['name' => 'Teknisi 1 - Team B', 'email' => 'teknisi.b1@fibermedia.test', 'team' => 'Team B', 'phone' => '081200000103'],
            ['name' => 'Teknisi 2 - Team B', 'email' => 'teknisi.b2@fibermedia.test', 'team' => 'Team B', 'phone' => '081200000104'],
            ['name' => 'Teknisi 1 - Team C', 'email' => 'teknisi.c1@fibermedia.test', 'team' => 'Team C', 'phone' => '081200000105'],
            ['name' => 'Teknisi 2 - Team C', 'email' => 'teknisi.c2@fibermedia.test', 'team' => 'Team C', 'phone' => '081200000106'],
            ['name' => 'Teknisi 1 - Team D', 'email' => 'teknisi.d1@fibermedia.test', 'team' => 'Team D', 'phone' => '081200000107'],
            ['name' => 'Teknisi 2 - Team D', 'email' => 'teknisi.d2@fibermedia.test', 'team' => 'Team D', 'phone' => '081200000108'],
        ];

        foreach ($newTechnicians as $techData) {
            $techUser = User::firstOrCreate([
                'email' => $techData['email'],
            ], [
                'name' => $techData['name'],
                'password' => bcrypt('password'),
                'phone' => $techData['phone'],
                'status' => 'active',
                'team' => $techData['team'],
            ]);
            if (! $techUser->roles()->exists()) {
                $techUser->assignRole('Teknisi');
            }
        }
    }
}
