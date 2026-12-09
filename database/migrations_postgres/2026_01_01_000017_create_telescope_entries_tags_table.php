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
        Schema::create('telescope_entries_tags', function (Blueprint $table) {
            $table->char('entry_uuid', 36);
            $table->string('tag', 255);

            $table->primary(['entry_uuid', 'tag']);

            // Foreign keys
            $table->foreign('entry_uuid')->references('uuid')->on('telescope_entries')->onDelete('cascade');

            // Indexes
            $table->index('tag', 'telescope_entries_tags_tag_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('telescope_entries_tags');
    }
};
