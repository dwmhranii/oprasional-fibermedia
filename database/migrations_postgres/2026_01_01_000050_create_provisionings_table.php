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
        Schema::create('provisionings', function (Blueprint $table) {
            $table->id();
            $table->string('provisioning_number', 25);
            $table->unsignedBigInteger('submission_id');
            $table->unsignedBigInteger('admin_id');
            $table->string('bfass_username', 100)->nullable();
            $table->text('bfass_password')->nullable();
            $table->string('vlan', 255)->nullable();
            $table->string('odp', 255)->nullable();
            $table->string('onu_serial_number', 255)->nullable();
            $table->string('bfass_account_id', 100)->nullable();
            $table->string('bfass_status', 20)->default('pending');
            $table->string('service_type', 20)->default('PPPOE');
            $table->string('nas_server', 100)->nullable();
            $table->string('nas_ip', 45)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('ip_pool', 50)->nullable();
            $table->string('bandwidth_profile', 50)->nullable();
            $table->integer('bandwidth_up')->nullable();
            $table->integer('bandwidth_down')->nullable();
            $table->string('status', 30)->default('pending');
            $table->integer('retry_count')->default(0);
            $table->json('bfass_response')->nullable();
            $table->json('error_log')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('provisioned_at')->nullable();
            $table->timestamp('credentials_saved_at')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->string('idempotency_key', 255)->nullable();
            $table->text('last_error')->nullable();
            $table->string('failure_reason', 255)->nullable();

            // Foreign keys
            $table->foreign('admin_id')->references('id')->on('users');
            $table->foreign('submission_id')->references('id')->on('submissions')->onDelete('cascade');

            // Indexes
            $table->unique('provisioning_number', 'provisionings_provisioning_number_unique');
            $table->unique('submission_id', 'provisionings_submission_id_unique');
            $table->unique('bfass_username', 'provisionings_bfass_username_unique');
            $table->unique('idempotency_key', 'provisionings_idempotency_key_unique');
            $table->index('status', 'provisionings_status_index');
            $table->index('created_at', 'provisionings_created_at_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('provisionings');
    }
};
