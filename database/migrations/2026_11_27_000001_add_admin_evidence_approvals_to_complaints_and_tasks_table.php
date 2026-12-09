<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('complaints') && ! Schema::hasColumn('complaints', 'admin_evidence_approvals')) {
            Schema::table('complaints', function (Blueprint $table) {
                $table->json('admin_evidence_approvals')->nullable()->after('review_note');
            });
        }

        if (Schema::hasTable('tasks') && ! Schema::hasColumn('tasks', 'admin_evidence_approvals')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->json('admin_evidence_approvals')->nullable()->after('review_note');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('complaints') && Schema::hasColumn('complaints', 'admin_evidence_approvals')) {
            Schema::table('complaints', function (Blueprint $table) {
                $table->dropColumn('admin_evidence_approvals');
            });
        }

        if (Schema::hasTable('tasks') && Schema::hasColumn('tasks', 'admin_evidence_approvals')) {
            Schema::table('tasks', function (Blueprint $table) {
                $table->dropColumn('admin_evidence_approvals');
            });
        }
    }
};
