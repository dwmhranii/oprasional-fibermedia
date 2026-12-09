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
        Schema::create('media', function (Blueprint $table) {
            $table->id();
            $table->string('mediable_type', 255)->nullable();
            $table->unsignedBigInteger('mediable_id')->nullable();
            $table->string('kind', 255);
            $table->string('disk', 255)->default('private');
            $table->string('path', 255);
            $table->string('sha256', 64);
            $table->unsignedBigInteger('size');
            $table->string('mime', 100)->nullable();
            $table->timestamp('captured_at')->nullable();
            $table->timestamp('received_at')->useCurrent();
            $table->decimal('selisih_jam', 6, 2)->nullable();
            $table->decimal('lat', 10, 7)->nullable();
            $table->decimal('lng', 10, 7)->nullable();
            $table->decimal('accuracy', 8, 2)->nullable();
            $table->unsignedBigInteger('device_id')->nullable();
            $table->unsignedBigInteger('uploaded_by_id')->nullable();
            $table->boolean('is_anomaly')->default(false);
            $table->json('anomaly_reasons')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('uploaded_by_id')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->index(['mediable_type', 'mediable_id'], 'media_mediable_type_mediable_id_index');
            $table->index('sha256', 'media_sha256_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('media');
    }
};
