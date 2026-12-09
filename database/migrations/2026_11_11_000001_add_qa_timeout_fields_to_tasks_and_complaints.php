<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Tambah kolom batas waktu QA pada tabel tasks (PSB)
        if (Schema::hasTable('tasks')) {
            Schema::table('tasks', function (Blueprint $table) {
                if (! Schema::hasColumn('tasks', 'qa_submitted_at')) {
                    $table->timestamp('qa_submitted_at')->nullable()->after('review_note');
                }
                if (! Schema::hasColumn('tasks', 'qa_deadline_at')) {
                    $table->timestamp('qa_deadline_at')->nullable()->index()->after('qa_submitted_at');
                }
                if (! Schema::hasColumn('tasks', 'qa_bypassed_timeout')) {
                    $table->boolean('qa_bypassed_timeout')->default(false)->after('qa_deadline_at');
                }
            });
        }

        // 2. Tambah kolom batas waktu QA pada tabel complaints (Gangguan)
        if (Schema::hasTable('complaints')) {
            Schema::table('complaints', function (Blueprint $table) {
                if (! Schema::hasColumn('complaints', 'qa_submitted_at')) {
                    $table->timestamp('qa_submitted_at')->nullable()->after('review_note');
                }
                if (! Schema::hasColumn('complaints', 'qa_deadline_at')) {
                    $table->timestamp('qa_deadline_at')->nullable()->index()->after('qa_submitted_at');
                }
                if (! Schema::hasColumn('complaints', 'qa_bypassed_timeout')) {
                    $table->boolean('qa_bypassed_timeout')->default(false)->after('qa_deadline_at');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('tasks')) {
            Schema::table('tasks', function (Blueprint $table) {
                $cols = array_filter([
                    Schema::hasColumn('tasks', 'qa_bypassed_timeout') ? 'qa_bypassed_timeout' : null,
                    Schema::hasColumn('tasks', 'qa_deadline_at') ? 'qa_deadline_at' : null,
                    Schema::hasColumn('tasks', 'qa_submitted_at') ? 'qa_submitted_at' : null,
                ]);
                if (! empty($cols)) {
                    $table->dropColumn(array_values($cols));
                }
            });
        }

        if (Schema::hasTable('complaints')) {
            Schema::table('complaints', function (Blueprint $table) {
                $cols = array_filter([
                    Schema::hasColumn('complaints', 'qa_bypassed_timeout') ? 'qa_bypassed_timeout' : null,
                    Schema::hasColumn('complaints', 'qa_deadline_at') ? 'qa_deadline_at' : null,
                    Schema::hasColumn('complaints', 'qa_submitted_at') ? 'qa_submitted_at' : null,
                ]);
                if (! empty($cols)) {
                    $table->dropColumn(array_values($cols));
                }
            });
        }
    }
};
