<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('numbering_settings')) {
            Schema::create('numbering_settings', function (Blueprint $table) {
                $table->id();
                $table->string('type', 32)->unique(); // 'psb', 'complaint', 'customer'
                $table->string('label', 100);
                $table->string('prefix', 20);
                $table->string('date_format', 20)->default('YYYYMMDD'); // 'YYYYMMDD', 'YYYYMM', 'none'
                $table->string('delimiter', 5)->default('-');
                $table->unsignedSmallInteger('sequence_length')->default(4); // 4 or 5
                $table->string('reset_cycle', 20)->default('daily'); // 'daily', 'monthly', 'never'
                $table->timestamps();
            });

            // Seed default settings per PRD v1.4
            DB::table('numbering_settings')->insert([
                [
                    'type' => 'psb',
                    'label' => 'Tiket PSB (Pemasangan Baru)',
                    'prefix' => 'PSB',
                    'date_format' => 'YYYYMMDD',
                    'delimiter' => '-',
                    'sequence_length' => 4,
                    'reset_cycle' => 'daily',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'type' => 'complaint',
                    'label' => 'Tiket Pengaduan Gangguan',
                    'prefix' => 'COMP',
                    'date_format' => 'YYYYMMDD',
                    'delimiter' => '-',
                    'sequence_length' => 4,
                    'reset_cycle' => 'daily',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
                [
                    'type' => 'customer',
                    'label' => 'Nomor Sambungan Pelanggan',
                    'prefix' => 'FM',
                    'date_format' => 'YYYYMM',
                    'delimiter' => '-',
                    'sequence_length' => 4,
                    'reset_cycle' => 'monthly',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }

        if (! Schema::hasTable('sequence_counters')) {
            Schema::create('sequence_counters', function (Blueprint $table) {
                $table->id();
                $table->string('type', 32);
                $table->string('period_key', 32); // '20261121', '202611', 'all'
                $table->unsignedBigInteger('last_number')->default(0);
                $table->timestamps();

                $table->unique(['type', 'period_key']);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sequence_counters');
        Schema::dropIfExists('numbering_settings');
    }
};
