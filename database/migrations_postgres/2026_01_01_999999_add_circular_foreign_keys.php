<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            if (Schema::hasTable('tasks') && Schema::hasColumn('customers', 'installed_task_id')) {
                $table->foreign('installed_task_id')
                    ->references('id')
                    ->on('tasks')
                    ->onDelete('set null');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            try {
                $table->dropForeign(['installed_task_id']);
            } catch (\Throwable $e) {}
        });
    }
};
