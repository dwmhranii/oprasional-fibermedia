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
        Schema::create('network_status_logs', function (Blueprint $table) {
            $table->id();
            $table->string('node_type', 30);
            $table->unsignedBigInteger('node_id');
            $table->string('from_status', 30)->nullable();
            $table->string('to_status', 30);
            $table->text('reason')->nullable();
            $table->string('source', 30)->default('manual');
            $table->unsignedBigInteger('user_id')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('user_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->index('node_type', 'network_status_logs_node_type_index');
            $table->index('node_id', 'network_status_logs_node_id_index');
            $table->index('to_status', 'network_status_logs_to_status_index');
            $table->index('source', 'network_status_logs_source_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('network_status_logs');
    }
};
