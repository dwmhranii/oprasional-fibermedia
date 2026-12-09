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
        Schema::create('submission_document_reviews', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('submission_document_id');
            $table->string('status', 255);
            $table->text('review_notes')->nullable();
            $table->unsignedBigInteger('reviewed_by')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            // Foreign keys
            $table->foreign('reviewed_by')->references('id')->on('users')->onDelete('set null');
            $table->foreign('submission_document_id')->references('id')->on('submission_documents')->onDelete('cascade');

            // Indexes
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('submission_document_reviews');
    }
};
