<?php

namespace App\Services;

class ComplaintTicketNumberService
{
    /**
     * Generate format nomor tiket pengaduan gangguan menggunakan NumberingService
     */
    public function generate(): string
    {
        return app(NumberingService::class)->generate('complaint');
    }
}
