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
        Schema::create('incident_customers', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('incident_id');
            $table->unsignedBigInteger('customer_id');
            $table->string('state', 30)->default('affected');
            $table->timestamp('first_seen_at')->useCurrent();
            $table->timestamp('restored_at')->nullable();
            $table->unsignedBigInteger('split_complaint_id')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('customer_id')->references('id')->on('customers')->onDelete('cascade');
            $table->foreign('incident_id')->references('id')->on('incidents')->onDelete('cascade');
            $table->foreign('split_complaint_id')->references('id')->on('complaints')->onDelete('set null');

            // Indexes
            $table->unique(['incident_id', 'customer_id'], 'uniq_incident_customer');
            $table->index('state', 'incident_customers_state_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('incident_customers');
    }
};
