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
        Schema::create('cable_tracks', function (Blueprint $table) {
            $table->id();
            $table->string('client_uuid', 100);
            $table->string('name', 150);
            $table->json('coordinates');
            $table->unsignedInteger('raw_points_count')->default(0);
            $table->unsignedInteger('simplified_points_count')->default(0);
            $table->decimal('total_length_meters', 10, 2)->default(0.00);
            $table->unsignedBigInteger('created_by_id')->nullable();
            $table->string('status', 30)->default('proposed');
            $table->string('operational_status', 30)->default('normal');
            $table->text('notes')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('connected_odc_id')->nullable();
            $table->unsignedBigInteger('connected_odp_id')->nullable();
            $table->json('downstream_odp_ids')->nullable();

            // Foreign keys
            $table->foreign('connected_odc_id')->references('id')->on('odcs')->onDelete('set null');
            $table->foreign('connected_odp_id')->references('id')->on('odps')->onDelete('set null');
            $table->foreign('created_by_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique('client_uuid', 'cable_tracks_client_uuid_unique');
            $table->index('status', 'cable_tracks_status_index');
            $table->index('operational_status', 'cable_tracks_operational_status_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('cable_tracks');
    }
};
