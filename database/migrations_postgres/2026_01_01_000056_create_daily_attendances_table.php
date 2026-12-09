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
        Schema::create('daily_attendances', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id');
            $table->date('work_date');
            $table->string('track', 20)->default('office');
            $table->string('status', 30)->default('alpa');
            $table->timestamp('check_in_at')->nullable();
            $table->decimal('check_in_lat', 10, 7)->nullable();
            $table->decimal('check_in_lng', 10, 7)->nullable();
            $table->decimal('check_in_accuracy', 8, 2)->nullable();
            $table->unsignedBigInteger('check_in_media_id')->nullable();
            $table->timestamp('check_out_at')->nullable();
            $table->unsignedBigInteger('check_out_media_id')->nullable();
            $table->decimal('check_out_lat', 10, 7)->nullable();
            $table->decimal('check_out_lng', 10, 7)->nullable();
            $table->decimal('check_out_accuracy', 8, 2)->nullable();
            $table->unsignedBigInteger('device_id')->nullable();
            $table->string('client_ip', 45)->nullable();
            $table->unsignedBigInteger('set_by_id')->nullable();
            $table->text('note')->nullable();
            $table->boolean('is_manual')->default(false);
            $table->boolean('is_suspicious')->default(false);
            $table->string('suspicious_reason', 255)->nullable();
            $table->string('review_status', 30)->nullable();
            $table->unsignedBigInteger('reviewed_by_id')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_notes')->nullable();
            $table->unsignedBigInteger('office_id')->nullable();
            $table->decimal('office_distance_meters', 8, 2)->nullable();
            $table->unsignedInteger('late_minutes')->default(0);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('check_out_media_id')->references('id')->on('media')->onDelete('set null');
            $table->foreign('office_id')->references('id')->on('office_locations')->onDelete('set null');
            $table->foreign('reviewed_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('set_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');

            // Indexes
            $table->unique(['user_id', 'work_date'], 'daily_attendances_user_id_work_date_unique');
            $table->index(['work_date', 'status'], 'daily_attendances_work_date_status_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('daily_attendances');
    }
};
