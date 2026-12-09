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
        Schema::create('sla_breaches', function (Blueprint $table) {
            $table->id();
            $table->string('breach_type', 255);
            $table->string('entity_type', 255);
            $table->unsignedBigInteger('entity_id');
            $table->text('description');
            $table->timestamp('detected_at')->useCurrent();
            $table->timestamp('resolved_at')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Indexes
            $table->index(['breach_type', 'entity_type', 'entity_id'], 'idx_sla_breach_entity');
            $table->index('resolved_at', 'sla_breaches_resolved_at_index');
            $table->index('detected_at', 'sla_breaches_detected_at_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sla_breaches');
    }
};
