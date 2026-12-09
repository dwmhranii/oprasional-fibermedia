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
        Schema::create('round_robin_pointers', function (Blueprint $table) {
            $table->id();
            $table->string('queue_type', 255);
            $table->unsignedBigInteger('last_team_id')->nullable();
            $table->unsignedBigInteger('last_user_id')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('last_team_id')->references('id')->on('teams')->onDelete('set null');
            $table->foreign('last_user_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique('queue_type', 'round_robin_pointers_queue_type_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('round_robin_pointers');
    }
};
