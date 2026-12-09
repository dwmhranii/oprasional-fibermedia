<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check');
            DB::statement("ALTER TABLE complaints ADD CONSTRAINT complaints_status_check CHECK (status IN (
                'open',
                'unassigned',
                'escalated_to_admin',
                'assigned',
                'in_progress',
                'phase_1_completed',
                'pending_customer',
                'resolved',
                'closed',
                'cancelled',
                'reopened'
            ))");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check');
            DB::statement("ALTER TABLE complaints ADD CONSTRAINT complaints_status_check CHECK (status IN (
                'open',
                'assigned',
                'in_progress',
                'pending_customer',
                'resolved',
                'closed',
                'cancelled',
                'reopened'
            ))");
        }
    }
};
