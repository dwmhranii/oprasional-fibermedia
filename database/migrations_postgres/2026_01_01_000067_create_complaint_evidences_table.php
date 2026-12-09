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
        Schema::create('complaint_evidences', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('complaint_id');
            $table->unsignedBigInteger('assignment_id');
            $table->json('photos');
            $table->text('description');
            $table->enum('resolution_category', ['cable_broken','ont_faulty','ont_reset','splitter_odp_issue','config_issue','customer_side','billing_resolved','other']);
            $table->string('opm_redaman', 20)->nullable();
            $table->timestamp('submitted_at')->useCurrent();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('assignment_id')->references('id')->on('complaint_assignments')->onDelete('cascade');
            $table->foreign('complaint_id')->references('id')->on('complaints')->onDelete('cascade');

            // Indexes
            $table->index('complaint_id', 'complaint_evidences_complaint_id_index');
            $table->index('assignment_id', 'complaint_evidences_assignment_id_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('complaint_evidences');
    }
};
