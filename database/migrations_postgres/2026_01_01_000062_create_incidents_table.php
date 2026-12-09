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
        Schema::create('incidents', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50);
            $table->string('node_type', 30);
            $table->unsignedBigInteger('node_id');
            $table->string('status', 30)->default('open');
            $table->string('severity', 30)->default('disrupted');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('detected_at')->useCurrent();
            $table->timestamp('resolved_at')->nullable();
            $table->unsignedBigInteger('merged_into_id')->nullable();
            $table->string('source', 30)->default('manual');
            $table->text('summary')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('created_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('merged_into_id')->references('id')->on('incidents')->onDelete('set null');

            // Indexes
            $table->unique('code', 'incidents_code_unique');
            $table->index(['node_type', 'node_id'], 'incidents_node_type_node_id_index');
            $table->index('node_type', 'incidents_node_type_index');
            $table->index('node_id', 'incidents_node_id_index');
            $table->index('status', 'incidents_status_index');
            $table->index('severity', 'incidents_severity_index');
            $table->index('source', 'incidents_source_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('incidents');
    }
};
