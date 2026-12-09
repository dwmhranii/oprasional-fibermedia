<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DispatchSetting extends Model
{
    protected $fillable = [
        'ticket_type',
        'key',
        'value',
        'min_members_present',
        'accept_timeout_menit',
        'max_oper',
    ];

    protected $casts = [
        'value' => 'array',
        'min_members_present' => 'integer',
        'accept_timeout_menit' => 'integer',
        'max_oper' => 'integer',
    ];

    /**
     * Get active dispatch configuration values.
     */
    public static function getEffective(): array
    {
        $row = static::whereNull('ticket_type')->whereNull('key')->first();

        // Also check if individual keys exist in key-value format
        $minMembers = static::where('key', 'min_members_present')->value('value');
        $timeout = static::where('key', 'accept_timeout_menit')->orWhere('key', 'response_timeout_minutes')->value('value');
        $maxOper = static::where('key', 'max_oper')->orWhere('key', 'max_handover_count')->value('value');
        $qaChecking = static::where('key', 'qa_checking_enabled')->value('value');
        $qaTimeout = static::where('key', 'qa_timeout_menit')->value('value');
        $qaAutoBypass = static::where('key', 'qa_auto_bypass')->value('value');
        $shiftEnabled = static::where('key', 'shift_enabled')->value('value');
        $shiftStartTime = static::where('key', 'shift_start_time')->value('value');
        $shiftEndTime = static::where('key', 'shift_end_time')->value('value');
        $shiftLateTolerance = static::where('key', 'shift_late_tolerance_minutes')->value('value');
        $gpsAccuracyTolerance = static::where('key', 'gps_accuracy_tolerance_meters')->value('value');

        return [
            'min_members_present' => $minMembers ? (int) (is_array($minMembers) ? ($minMembers['val'] ?? 1) : $minMembers) : ($row?->min_members_present ?? 1),
            'accept_timeout_menit' => $timeout ? (int) (is_array($timeout) ? ($timeout['val'] ?? 15) : $timeout) : ($row?->accept_timeout_menit ?? 15),
            'max_oper' => $maxOper ? (int) (is_array($maxOper) ? ($maxOper['val'] ?? 3) : $maxOper) : ($row?->max_oper ?? 3),
            'qa_checking_enabled' => $qaChecking !== null ? (bool) (is_array($qaChecking) ? ($qaChecking['val'] ?? true) : $qaChecking) : true,
            'qa_timeout_menit' => $qaTimeout ? (int) (is_array($qaTimeout) ? ($qaTimeout['val'] ?? 15) : $qaTimeout) : 15,
            'qa_auto_bypass' => $qaAutoBypass !== null ? (bool) (is_array($qaAutoBypass) ? ($qaAutoBypass['val'] ?? true) : $qaAutoBypass) : true,
            'shift_enabled' => $shiftEnabled !== null ? (bool) (is_array($shiftEnabled) ? ($shiftEnabled['val'] ?? false) : $shiftEnabled) : false,
            'shift_start_time' => $shiftStartTime ? (string) (is_array($shiftStartTime) ? ($shiftStartTime['val'] ?? '08:00') : $shiftStartTime) : '08:00',
            'shift_end_time' => $shiftEndTime ? (string) (is_array($shiftEndTime) ? ($shiftEndTime['val'] ?? '17:00') : $shiftEndTime) : '17:00',
            'shift_late_tolerance_minutes' => $shiftLateTolerance !== null ? (int) (is_array($shiftLateTolerance) ? ($shiftLateTolerance['val'] ?? 0) : $shiftLateTolerance) : 0,
            'gps_accuracy_tolerance_meters' => $gpsAccuracyTolerance !== null ? (int) (is_array($gpsAccuracyTolerance) ? ($gpsAccuracyTolerance['val'] ?? 100) : $gpsAccuracyTolerance) : 100,
        ];
    }
}
