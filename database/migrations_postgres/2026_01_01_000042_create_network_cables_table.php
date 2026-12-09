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
        Schema::create('network_cables', function (Blueprint $table) {
            $table->id();
            $table->string('code', 100)->nullable();
            $table->string('name', 255);
            $table->string('from_type', 50);
            $table->unsignedBigInteger('from_id')->nullable();
            $table->string('from_name', 255)->nullable();
            $table->string('to_type', 50);
            $table->unsignedBigInteger('to_id')->nullable();
            $table->string('to_name', 255)->nullable();
            $table->string('kind', 30);
            $table->boolean('is_backbone')->default(false);
            $table->json('route')->nullable();
            $table->decimal('length_m', 10, 2)->default(0.00);
            $table->boolean('route_drawn')->default(false);
            $table->string('status', 30)->default('normal');
            $table->text('notes')->nullable();
            $table->unsignedInteger('rev')->default(1);
            $table->string('client_uuid', 100)->nullable();
            $table->unsignedBigInteger('created_by_id')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->softDeletes();

            // Foreign keys
            $table->foreign('created_by_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique('code', 'network_cables_code_unique');
            $table->unique('client_uuid', 'network_cables_client_uuid_unique');
            $table->index('from_type', 'network_cables_from_type_index');
            $table->index('from_id', 'network_cables_from_id_index');
            $table->index('to_type', 'network_cables_to_type_index');
            $table->index('to_id', 'network_cables_to_id_index');
            $table->index('kind', 'network_cables_kind_index');
            $table->index('route_drawn', 'network_cables_route_drawn_index');
            $table->index('status', 'network_cables_status_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('network_cables');
    }
};
