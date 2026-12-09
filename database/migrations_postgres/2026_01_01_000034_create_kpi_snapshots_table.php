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
        Schema::create('kpi_snapshots', function (Blueprint $table) {
            $table->id();
            $table->string('period', 7);
            $table->string('subject_type', 255);
            $table->unsignedBigInteger('subject_id');
            $table->json('metrics');
            $table->json('weights');
            $table->decimal('score', 5, 2);
            $table->unsignedInteger('settings_version')->default(1);
            $table->boolean('is_read_only')->default(false);
            $table->timestamp('computed_at')->useCurrent();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Indexes
            $table->unique(['period', 'subject_type', 'subject_id'], 'kpi_snapshots_period_subject_type_subject_id_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('kpi_snapshots');
    }
};
