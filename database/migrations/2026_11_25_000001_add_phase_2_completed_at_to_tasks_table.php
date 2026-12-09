<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tambah kolom phase_2_completed_at pada tabel tasks agar sinkron dengan PhaseWorkflowService dan tabel complaints.
     */
    public function up(): void
    {
        if (Schema::hasTable('tasks') && ! Schema::hasColumn('tasks', 'phase_2_completed_at')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->timestamp('phase_2_completed_at')->nullable()->after('phase_1_submitted_at');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('tasks') && Schema::hasColumn('tasks', 'phase_2_completed_at')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn('phase_2_completed_at');
            });
        }
    }
};
