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
        Schema::create('complaints', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('incident_id')->nullable();
            $table->string('ticket_number', 25);
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->string('customer_code', 50)->nullable();
            $table->string('customer_name', 255);
            $table->string('customer_phone', 25);
            $table->text('customer_address');
            $table->decimal('customer_lat', 10, 7)->nullable();
            $table->decimal('customer_lng', 10, 7)->nullable();
            $table->string('area', 100);
            $table->string('assigned_team', 50)->nullable();
            $table->text('whatsapp_message')->nullable();
            $table->timestamp('phase_1_completed_at')->nullable();
            $table->timestamp('phase_2_completed_at')->nullable();
            $table->json('attachments')->nullable();
            $table->enum('category', ['no_signal','slow_speed','intermittent','equipment','billing','relocation','other']);
            $table->unsignedBigInteger('complaint_type_id')->nullable();
            $table->string('subject', 255);
            $table->text('description');
            $table->enum('priority', ['low','medium','high','critical'])->default('medium');
            $table->unsignedInteger('sla_target_minutes')->nullable();
            $table->boolean('is_mass')->default(false);
            $table->boolean('is_mass_outage')->default(false);
            $table->string('affected_element_type', 50)->nullable();
            $table->unsignedBigInteger('affected_element_id')->nullable();
            $table->string('status', 50)->default('open');
            $table->unsignedBigInteger('created_by_id');
            $table->enum('resolution_type', ['remote','onsite'])->nullable();
            $table->enum('resolution_category', ['cable_broken','ont_faulty','ont_reset','splitter_odp_issue','config_issue','customer_side','billing_resolved','other'])->nullable();
            $table->text('status_reason')->nullable();
            $table->unsignedBigInteger('verified_by_id')->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->text('verified_notes')->nullable();
            $table->timestamp('sla_response_due_at')->nullable();
            $table->timestamp('sla_resolve_due_at')->nullable();
            $table->timestamp('sla_paused_at')->nullable();
            $table->unsignedInteger('sla_paused_seconds')->default(0);
            $table->unsignedBigInteger('pause_reason_id')->nullable();
            $table->string('pause_photo_path', 255)->nullable();
            $table->decimal('pause_lat', 10, 7)->nullable();
            $table->decimal('pause_lng', 10, 7)->nullable();
            $table->boolean('is_sla_breached')->default(false);
            $table->timestamp('first_response_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamp('reopened_at')->nullable();
            $table->unsignedBigInteger('reopened_by_id')->nullable();
            $table->unsignedInteger('reopen_count')->default(0);
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->unsignedBigInteger('assigned_team_id')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->unsignedBigInteger('accepted_by_id')->nullable();
            $table->timestamp('response_deadline_at')->nullable();
            $table->unsignedInteger('reassign_count')->default(0);
            $table->timestamp('unassigned_since')->nullable();
            $table->unsignedTinyInteger('customer_rating')->nullable();
            $table->string('rating_note', 255)->nullable();
            $table->timestamp('rated_at')->nullable();
            $table->unsignedBigInteger('rated_by_id')->nullable();
            $table->string('review_status', 30)->default('none');
            $table->json('review_flags')->nullable();
            $table->unsignedBigInteger('reviewed_by')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('review_note')->nullable();
            $table->timestamp('qa_submitted_at')->nullable();
            $table->timestamp('qa_deadline_at')->nullable();
            $table->boolean('qa_bypassed_timeout')->default(false);
            $table->softDeletes();

            // Foreign keys
            $table->foreign('accepted_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('assigned_team_id')->references('id')->on('teams')->onDelete('set null');
            $table->foreign('complaint_type_id')->references('id')->on('complaint_types')->onDelete('set null');
            $table->foreign('created_by_id')->references('id')->on('users');
            $table->foreign('customer_id')->references('id')->on('customers')->onDelete('set null');
            $table->foreign('incident_id')->references('id')->on('incidents')->onDelete('set null');
            $table->foreign('pause_reason_id')->references('id')->on('pause_reasons')->onDelete('set null');
            $table->foreign('rated_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('reopened_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('reviewed_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('verified_by_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique('ticket_number', 'complaints_ticket_number_unique');
            $table->unique('incident_id', 'uniq_complaint_incident');
            $table->index('status', 'complaints_status_index');
            $table->index('area', 'complaints_area_index');
            $table->index('customer_phone', 'complaints_customer_phone_index');
            $table->index('customer_code', 'complaints_customer_code_index');
            $table->index('priority', 'complaints_priority_index');
            $table->index('created_at', 'complaints_created_at_index');
            $table->index(['sla_resolve_due_at', 'is_sla_breached'], 'complaints_sla_resolve_due_at_is_sla_breached_index');
            $table->index('assigned_team', 'complaints_assigned_team_index');
            $table->index('review_status', 'complaints_review_status_index');
            $table->index('is_mass_outage', 'complaints_is_mass_outage_index');
            $table->index('is_mass', 'complaints_is_mass_index');
            $table->index('qa_deadline_at', 'complaints_qa_deadline_at_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('complaints');
    }
};
