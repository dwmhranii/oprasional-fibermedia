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
        Schema::create('dispatch_settings', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_type', 255)->nullable();
            $table->string('key', 255);
            $table->json('value');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedInteger('min_members_present')->default(1);
            $table->unsignedInteger('accept_timeout_menit')->default(15);
            $table->unsignedInteger('max_oper')->default(3);
            $table->boolean('incident_auto_create')->default(false);
            $table->string('incident_priority', 30)->default('high');

            // Indexes
            $table->unique(['ticket_type', 'key'], 'dispatch_settings_ticket_type_key_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('dispatch_settings');
    }
};
