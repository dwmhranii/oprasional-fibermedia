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
        Schema::create('odps', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('odc_id')->nullable();
            $table->string('code', 50);
            $table->string('name', 150);
            $table->text('address')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->unsignedSmallInteger('port_capacity')->default(8);
            $table->string('wilayah', 100)->nullable();
            $table->text('notes')->nullable();
            $table->unsignedInteger('rev')->default(1);
            $table->boolean('is_active')->default(true);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->softDeletes();
            $table->string('client_uuid', 100)->nullable();
            $table->string('status', 30)->default('approved');
            $table->boolean('needs_review')->default(false);
            $table->boolean('is_approved')->default(true);
            $table->string('operational_status', 30)->default('normal');
            $table->decimal('proposed_latitude', 10, 7)->nullable();
            $table->decimal('proposed_longitude', 10, 7)->nullable();
            $table->unsignedBigInteger('created_by_id')->nullable();

            // Foreign keys
            $table->foreign('created_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('odc_id')->references('id')->on('odcs')->onDelete('set null');

            // Indexes
            $table->unique('code', 'odps_code_unique');
            $table->unique('client_uuid', 'odps_client_uuid_unique');
            $table->index('wilayah', 'odps_wilayah_index');
            $table->index('status', 'odps_status_index');
            $table->index('operational_status', 'odps_operational_status_index');
            $table->index('needs_review', 'odps_needs_review_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('odps');
    }
};
