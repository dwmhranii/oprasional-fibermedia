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
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->string('task_number', 25);
            $table->unsignedBigInteger('provisioning_id');
            $table->unsignedBigInteger('teknisi_id');
            $table->unsignedBigInteger('assigned_by');
            $table->string('assigned_team', 50)->nullable();
            $table->date('scheduled_date');
            $table->time('scheduled_start')->nullable();
            $table->time('scheduled_end')->nullable();
            $table->string('status', 20)->default('assigned');
            $table->integer('return_count')->default(0);
            $table->string('result', 20)->nullable();
            $table->text('completion_notes')->nullable();
            $table->smallInteger('customer_rating')->nullable();
            $table->string('rating_note', 255)->nullable();
            $table->timestamp('rated_at')->nullable();
            $table->json('photos')->default('\'{}\'');
            $table->timestamp('assigned_at')->useCurrent();
            $table->timestamp('accepted_at')->nullable();
            $table->timestamp('departed_at')->nullable();
            $table->timestamp('arrived_at')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('phase_1_submitted_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->decimal('completion_latitude', 10, 8)->nullable();
            $table->decimal('completion_longitude', 11, 8)->nullable();
            $table->decimal('completion_accuracy', 8, 2)->nullable();
            $table->timestamp('location_captured_at')->nullable();
            $table->string('customer_signature_path', 255)->nullable();
            $table->timestamp('signature_uploaded_at')->nullable();
            $table->unsignedBigInteger('signature_uploaded_by')->nullable();
            $table->unsignedBigInteger('assigned_team_id')->nullable();
            $table->unsignedBigInteger('accepted_by_id')->nullable();
            $table->timestamp('response_deadline_at')->nullable();
            $table->unsignedInteger('sla_target_minutes')->default(1440);
            $table->unsignedBigInteger('pause_reason_id')->nullable();
            $table->timestamp('paused_at')->nullable();
            $table->unsignedInteger('total_paused_minutes')->default(0);
            $table->unsignedInteger('reassign_count')->default(0);
            $table->timestamp('unassigned_since')->nullable();
            $table->unsignedBigInteger('rated_by_id')->nullable();
            $table->string('review_status', 30)->default('none');
            $table->json('review_flags')->nullable();
            $table->unsignedBigInteger('reviewed_by')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_note')->nullable();
            $table->timestamp('qa_submitted_at')->nullable();
            $table->timestamp('qa_deadline_at')->nullable();
            $table->boolean('qa_bypassed_timeout')->default(false);
            $table->boolean('has_port_conflict')->default(false);
            $table->unsignedBigInteger('selected_odp_id')->nullable();
            $table->unsignedSmallInteger('selected_odp_port')->nullable();
            $table->softDeletes();

            // Foreign keys
            $table->foreign('accepted_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('assigned_by')->references('id')->on('users');
            $table->foreign('assigned_team_id')->references('id')->on('teams')->onDelete('set null');
            $table->foreign('pause_reason_id')->references('id')->on('pause_reasons')->onDelete('set null');
            $table->foreign('provisioning_id')->references('id')->on('provisionings')->onDelete('cascade');
            $table->foreign('rated_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('reviewed_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('selected_odp_id')->references('id')->on('odps')->onDelete('set null');
            $table->foreign('signature_uploaded_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('teknisi_id')->references('id')->on('users');

            // Indexes
            $table->unique('task_number', 'tasks_task_number_unique');
            $table->index('scheduled_date', 'tasks_scheduled_date_index');
            $table->index('status', 'tasks_status_index');
            $table->index('created_at', 'tasks_created_at_index');
            $table->index('assigned_team', 'tasks_assigned_team_index');
            $table->index(['status', 'assigned_team_id'], 'tasks_status_assigned_team_id_index');
            $table->index('review_status', 'tasks_review_status_index');
            $table->index('qa_deadline_at', 'tasks_qa_deadline_at_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
