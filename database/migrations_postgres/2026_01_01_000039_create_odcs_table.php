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
        Schema::create('odcs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('olt_id')->nullable();
            $table->string('code', 50);
            $table->string('name', 150);
            $table->text('address')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->unsignedSmallInteger('capacity_odp')->default(24);
            $table->string('status', 30)->default('normal');
            $table->boolean('is_active')->default(true);
            $table->string('operational_status', 30)->default('normal');
            $table->string('wilayah', 100)->nullable();
            $table->text('notes')->nullable();
            $table->unsignedInteger('rev')->default(1);
            $table->string('client_uuid', 100)->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->softDeletes();

            // Foreign keys
            $table->foreign('olt_id')->references('id')->on('olts')->onDelete('set null');

            // Indexes
            $table->unique('code', 'odcs_code_unique');
            $table->unique('client_uuid', 'odcs_client_uuid_unique');
            $table->index('operational_status', 'odcs_operational_status_index');
            $table->index('wilayah', 'odcs_wilayah_index');
            $table->index('status', 'odcs_status_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('odcs');
    }
};
