<?php

namespace App\Services;

use App\Models\NumberingSetting;
use App\Models\SequenceCounter;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class NumberingService
{
    /**
     * Generate an atomic sequence number according to configured format.
     */
    public function generate(string $type, ?\DateTimeInterface $date = null): string
    {
        $d = $date ? Carbon::parse($date) : now();

        $setting = NumberingSetting::where('type', $type)->first();
        if (! $setting) {
            $setting = new NumberingSetting([
                'type' => $type,
                'prefix' => strtoupper($type),
                'date_format' => 'YYYYMMDD',
                'delimiter' => '-',
                'sequence_length' => 4,
                'reset_cycle' => 'daily',
            ]);
        }

        $periodKey = match ($setting->reset_cycle) {
            'monthly' => $d->format('Ym'),
            'never' => 'all',
            default => $d->format('Ymd'),
        };

        return DB::transaction(function () use ($type, $periodKey, $setting, $d) {
            $counter = SequenceCounter::where('type', $type)
                ->where('period_key', $periodKey)
                ->lockForUpdate()
                ->first();

            if (! $counter) {
                $counter = SequenceCounter::create([
                    'type' => $type,
                    'period_key' => $periodKey,
                    'last_number' => 0,
                ]);

                // Re-lock
                $counter = SequenceCounter::where('id', $counter->id)
                    ->lockForUpdate()
                    ->first();
            }

            $counter->increment('last_number');
            $nextSeq = (int) $counter->last_number;

            return $this->formatCode($setting, $nextSeq, $d);
        });
    }

    /**
     * Preview formatted numbering without advancing sequence counter.
     */
    public function preview(
        string $prefix,
        string $dateFormat,
        string $delimiter,
        int $sequenceLength,
        int $sequence = 1,
        ?\DateTimeInterface $date = null
    ): string {
        $d = $date ? Carbon::parse($date) : now();

        $dummy = new NumberingSetting([
            'prefix' => $prefix,
            'date_format' => $dateFormat,
            'delimiter' => $delimiter,
            'sequence_length' => $sequenceLength,
        ]);

        return $this->formatCode($dummy, $sequence, $d);
    }

    /**
     * Format the code string.
     */
    protected function formatCode(NumberingSetting $setting, int $sequence, Carbon $date): string
    {
        $parts = [];

        // 1. Prefix
        $prefix = trim($setting->prefix);
        if ($prefix !== '') {
            $parts[] = $prefix;
        }

        // 2. Date part
        $datePart = match (strtoupper($setting->date_format)) {
            'YYYYMMDD' => $date->format('Ymd'),
            'YYYYMM' => $date->format('Ym'),
            'YYYY' => $date->format('Y'),
            default => '',
        };
        if ($datePart !== '') {
            $parts[] = $datePart;
        }

        // 3. Sequence part
        $padLength = max(3, min(8, (int) $setting->sequence_length));
        $parts[] = str_pad((string) $sequence, $padLength, '0', STR_PAD_LEFT);

        $delimiter = $setting->delimiter ?? '-';

        return implode($delimiter, $parts);
    }
}
