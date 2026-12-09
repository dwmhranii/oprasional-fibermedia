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
        Schema::create('submissions', function (Blueprint $table) {
            $table->id();
            $table->string('submission_number', 25);
            $table->unsignedBigInteger('user_id');
            $table->unsignedBigInteger('sales_id')->nullable();
            $table->unsignedBigInteger('customer_id')->nullable();
            $table->string('customer_name', 100);
            $table->string('customer_code', 30)->nullable();
            $table->string('nik', 16);
            $table->string('nik_hash', 64)->nullable();
            $table->string('phone', 20);
            $table->string('phone_normalized', 20)->nullable();
            $table->string('email', 150)->nullable();
            $table->text('address');
            $table->string('district', 100)->nullable();
            $table->string('city', 100)->nullable();
            $table->string('province', 100)->nullable();
            $table->string('village', 255)->nullable();
            $table->string('postal_code', 10)->nullable();
            $table->decimal('lat', 10, 8)->nullable();
            $table->decimal('lng', 11, 8)->nullable();
            $table->string('package_name', 100);
            $table->string('package_speed', 30)->nullable();
            $table->decimal('package_price', 12, 2);
            $table->decimal('installation_fee', 12, 2)->default(0.00);
            $table->string('promo_code', 30)->nullable();
            $table->decimal('discount_amount', 12, 2)->default(0.00);
            $table->decimal('discount', 12, 2)->default(0.00);
            $table->decimal('total_price', 12, 2);
            $table->json('documents')->default('\'{}\'');
            $table->string('status', 30)->default('pending');
            $table->unsignedBigInteger('validated_by')->nullable();
            $table->timestamp('validated_at')->nullable();
            $table->text('validation_notes')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->json('notes')->default('\'{}\'');
            $table->json('duplicate_warnings')->nullable();
            $table->string('source', 20)->default('web');
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();
            $table->softDeletes();

            // Foreign keys
            $table->foreign('customer_id')->references('id')->on('customers')->onDelete('set null');
            $table->foreign('sales_id')->references('id')->on('users')->onDelete('set null');
            $table->foreign('user_id')->references('id')->on('users');
            $table->foreign('validated_by')->references('id')->on('users')->onDelete('set null');

            // Indexes
            $table->unique('submission_number', 'submissions_submission_number_unique');
            $table->index('district', 'submissions_district_index');
            $table->index('status', 'submissions_status_index');
            $table->index('created_at', 'submissions_created_at_index');
            $table->index('customer_code', 'submissions_customer_code_index');
            $table->index('nik_hash', 'submissions_nik_hash_index');
            $table->index('phone_normalized', 'submissions_phone_normalized_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('submissions');
    }
};
