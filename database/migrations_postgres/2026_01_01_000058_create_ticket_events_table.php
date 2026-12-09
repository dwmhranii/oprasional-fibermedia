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
        Schema::create('ticket_events', function (Blueprint $table) {
            $table->id();
            $table->string('eventable_type', 255);
            $table->unsignedBigInteger('eventable_id');
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('event', 255);
            $table->string('from_status', 255)->nullable();
            $table->string('to_status', 255)->nullable();
            $table->json('payload')->nullable();
            $table->timestamp('occurred_at')->useCurrent();

            // Foreign keys
            $table->foreign('actor_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->index(['eventable_type', 'eventable_id', 'occurred_at'], 'ticket_events_eventable_type_eventable_id_occurred_at_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('ticket_events');
    }
};
