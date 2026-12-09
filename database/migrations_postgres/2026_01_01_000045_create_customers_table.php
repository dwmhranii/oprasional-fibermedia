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
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('customer_code', 255);
            $table->string('name', 255);
            $table->text('address');
            $table->string('phone', 255);
            $table->string('package', 255);
            $table->string('odp_code', 255)->nullable();
            $table->enum('status', ['active','suspended','terminated'])->default('active');
            $table->boolean('is_online')->default(false);
            $table->timestamp('last_online_at')->nullable();
            $table->timestamp('last_offline_at')->nullable();
            $table->string('current_ip_address', 45)->nullable();
            $table->string('current_mac_address', 45)->nullable();
            $table->string('session_uptime', 50)->nullable();
            $table->string('session_id', 100)->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->string('external_ref', 100)->nullable();
            $table->text('nik')->nullable();
            $table->string('nik_hash', 64)->nullable();
            $table->string('email', 255)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('location_source', 30)->nullable()->default('manual');
            $table->string('phone_normalized', 20)->nullable();
            $table->string('service_type', 20)->default('pppoe');
            $table->unsignedBigInteger('bras_id')->nullable();
            $table->string('collector', 100)->nullable();
            $table->string('username', 100)->nullable();
            $table->text('password')->nullable();
            $table->unsignedBigInteger('package_id')->nullable();
            $table->decimal('monthly_price', 12, 2)->default(0.00);
            $table->string('local_address', 45)->nullable();
            $table->string('remote_address', 150)->nullable();
            $table->string('parent_queue', 100)->nullable();
            $table->string('rate_limit', 150)->nullable();
            $table->date('subscribed_at')->nullable();
            $table->date('expires_at')->nullable();
            $table->string('onu_index', 50)->nullable();
            $table->unsignedBigInteger('odp_id')->nullable();
            $table->unsignedSmallInteger('odp_port')->nullable();
            $table->decimal('debt', 14, 2)->default(0.00);
            $table->decimal('debt_amount', 12, 2)->default(0.00);
            $table->unsignedTinyInteger('billing_cycle_day')->default(1);
            $table->string('wilayah', 100)->nullable();
            $table->unsignedBigInteger('installed_by_team_id')->nullable();
            $table->unsignedBigInteger('installed_task_id')->nullable();
            $table->unsignedBigInteger('sales_id')->nullable();
            $table->text('notes')->nullable();
            $table->softDeletes();
            if (DB::getDriverName() === 'mysql') {
                $table->string('active_port_key', 64)->storedAs("IF(deleted_at IS NULL AND status IN ('active','suspended','held') AND odp_id IS NOT NULL AND odp_port IS NOT NULL, CONCAT(odp_id, ':', odp_port), NULL)")->nullable();
            } elseif (DB::getDriverName() === 'pgsql') {
                $table->string('active_port_key', 64)->storedAs("CASE WHEN deleted_at IS NULL AND status IN ('active','suspended','held') AND odp_id IS NOT NULL AND odp_port IS NOT NULL THEN (odp_id::text || ':' || odp_port::text) ELSE NULL END")->nullable();
            } else {
                $table->string('active_port_key', 64)->storedAs("CASE WHEN deleted_at IS NULL AND status IN ('active','suspended','held') AND odp_id IS NOT NULL AND odp_port IS NOT NULL THEN (odp_id || ':' || odp_port) ELSE NULL END")->nullable();
            }

            // Foreign keys
            $table->foreign('bras_id')->references('id')->on('bras_devices')->onDelete('set null');
            $table->foreign('installed_by_team_id')->references('id')->on('teams')->onDelete('set null');
            $table->foreign('odp_id')->references('id')->on('odps')->onDelete('set null');
            $table->foreign('package_id')->references('id')->on('packages')->onDelete('set null');
            $table->foreign('sales_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique('customer_code', 'customers_customer_code_unique');
            $table->unique('username', 'customers_username_unique');
            try {
                $table->unique('active_port_key', 'customers_odp_port_active_unique');
            } catch (\Throwable $e) {}
            $table->index('installed_task_id', 'customers_installed_task_id_foreign');
            $table->index(['status', 'expires_at'], 'customers_status_expires_at_index');
            $table->index('nik_hash', 'customers_nik_hash_index');
            $table->index('phone_normalized', 'customers_phone_normalized_index');
            $table->index('wilayah', 'customers_wilayah_index');
            $table->index('is_online', 'customers_is_online_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
