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
        Schema::create('odp_port_history', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('odp_id');
            $table->unsignedSmallInteger('port_number');
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->string('action', 30);
            $table->timestamp('held_until')->nullable();
            $table->timestamp('released_at')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by_id')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('created_by_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('customer_id')->references('id')->on('customers')->onDelete('set null');
            $table->foreign('odp_id')->references('id')->on('odps')->onDelete('cascade');

            // Indexes
            $table->index(['odp_id', 'port_number'], 'odp_port_history_odp_id_port_number_index');
            $table->index('customer_id', 'odp_port_history_customer_id_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('odp_port_history');
    }
};
