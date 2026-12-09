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
        Schema::create('bras_devices', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('ip_address', 45)->nullable();
            $table->unsignedSmallInteger('api_port')->default(8728);
            $table->string('username', 100)->nullable();
            $table->text('password')->nullable();
            $table->boolean('use_ssl')->default(false);
            $table->unsignedSmallInteger('timeout')->default(5);
            $table->timestamp('last_synced_at')->nullable();
            $table->string('last_sync_status', 30)->nullable();
            $table->text('last_sync_error')->nullable();
            $table->unsignedInteger('active_sessions_count')->default(0);
            $table->string('location', 150)->nullable();
            $table->text('notes')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Indexes
            $table->unique('name', 'bras_devices_name_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('bras_devices');
    }
};
