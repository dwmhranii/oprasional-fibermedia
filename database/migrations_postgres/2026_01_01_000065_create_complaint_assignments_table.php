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
        Schema::create('complaint_assignments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('complaint_id');
            $table->unsignedBigInteger('technician_id');
            $table->string('assigned_team', 50)->nullable();
            $table->unsignedBigInteger('assigned_by_id');
            $table->enum('assigned_by_role', ['admin','superadmin','system']);
            $table->boolean('is_manual_assignment')->default(false);
            $table->enum('status', ['assigned','in_progress','resolved','returned'])->default('assigned');
            $table->timestamp('scheduled_visit_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('assigned_at')->useCurrent();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamp('returned_at')->nullable();
            $table->text('return_reason')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('assigned_by_id')->references('id')->on('users');
            $table->foreign('complaint_id')->references('id')->on('complaints')->onDelete('cascade');
            $table->foreign('technician_id')->references('id')->on('users');

            // Indexes
            $table->index('complaint_id', 'complaint_assignments_complaint_id_index');
            $table->index('technician_id', 'complaint_assignments_technician_id_index');
            $table->index('status', 'complaint_assignments_status_index');
            $table->index('assigned_team', 'complaint_assignments_assigned_team_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('complaint_assignments');
    }
};
