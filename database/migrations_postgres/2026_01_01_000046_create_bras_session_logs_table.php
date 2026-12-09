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
        Schema::create('bras_session_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('bras_device_id');
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->string('username', 100);
            $table->string('event', 30);
            $table->string('ip_address', 45)->nullable();
            $table->string('mac_address', 45)->nullable();
            $table->string('uptime', 50)->nullable();
            $table->string('source', 30)->default('bras');
            $table->json('details')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('bras_device_id')->references('id')->on('bras_devices')->onDelete('cascade');
            $table->foreign('customer_id')->references('id')->on('customers')->onDelete('set null');

            // Indexes
            $table->index('username', 'bras_session_logs_username_index');
            $table->index('event', 'bras_session_logs_event_index');
            $table->index('source', 'bras_session_logs_source_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('bras_session_logs');
    }
};
