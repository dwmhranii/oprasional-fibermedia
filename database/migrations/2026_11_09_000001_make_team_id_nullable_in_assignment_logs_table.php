<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('assignment_logs')) {
            Schema::table('assignment_logs', function (Blueprint $table) {
                $table->unsignedBigInteger('team_id')->nullable()->change();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('assignment_logs')) {
            Schema::table('assignment_logs', function (Blueprint $table) {
                $table->unsignedBigInteger('team_id')->nullable(false)->change();
            });
        }
    }
};

