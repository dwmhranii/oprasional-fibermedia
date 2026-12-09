<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (\Illuminate\Support\Facades\DB::getDriverName() === 'sqlite') {
            // SQLite menyimpan string dengan panjang dinamis; menjalankan ->change() akan membangun ulang tabel dan menghapus klausa WHERE pada partial unique index.
            return;
        }

        Schema::table('customers', function (Blueprint $table) {
            $table->string('remote_address', 150)->nullable()->change();
            $table->string('rate_limit', 150)->nullable()->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (\Illuminate\Support\Facades\DB::getDriverName() === 'sqlite') {
            return;
        }

        Schema::table('customers', function (Blueprint $table) {
            $table->string('remote_address', 45)->nullable()->change();
            $table->string('rate_limit', 50)->nullable()->change();
        });
    }
};

