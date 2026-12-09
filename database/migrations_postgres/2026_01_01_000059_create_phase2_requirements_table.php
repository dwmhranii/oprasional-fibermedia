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
        Schema::create('phase2_requirements', function (Blueprint $table) {
            $table->id();
            $table->string('assignable_type', 255);
            $table->unsignedBigInteger('assignable_id');
            $table->unsignedBigInteger('user_id');
            $table->timestamp('required_at')->useCurrent();
            $table->timestamp('completed_at')->nullable();
            $table->unsignedBigInteger('waived_by_id')->nullable();
            $table->text('waive_reason')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('waived_by_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique(['assignable_type', 'assignable_id', 'user_id'], 'phase2_req_assignable_user_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('phase2_requirements');
    }
};
