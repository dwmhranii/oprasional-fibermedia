<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DispatchSettingResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $data = is_array($this->resource) ? $this->resource : $this->resource->toArray();

        $minMembers = (int) ($data['min_members_present'] ?? 1);
        $timeout = (int) ($data['accept_timeout_menit'] ?? 15);
        $maxOper = (int) ($data['max_oper'] ?? 3);
        $qaChecking = (bool) ($data['qa_checking_enabled'] ?? true);
        $qaTimeout = (int) ($data['qa_timeout_menit'] ?? 15);
        $qaAutoBypass = (bool) ($data['qa_auto_bypass'] ?? true);
        $shiftEnabled = (bool) ($data['shift_enabled'] ?? false);
        $shiftStartTime = (string) ($data['shift_start_time'] ?? '08:00');
        $shiftEndTime = (string) ($data['shift_end_time'] ?? '17:00');
        $shiftLateTolerance = (int) ($data['shift_late_tolerance_minutes'] ?? 0);
        $gpsAccuracyTolerance = (int) ($data['gps_accuracy_tolerance_meters'] ?? 100);

        return [
            'min_members_present' => $minMembers,
            'accept_timeout_menit' => $timeout,
            'max_oper' => $maxOper,
            'qa_checking_enabled' => $qaChecking,
            'qa_timeout_menit' => $qaTimeout,
            'qa_auto_bypass' => $qaAutoBypass,
            'shift_enabled' => $shiftEnabled,
            'shift_start_time' => $shiftStartTime,
            'shift_end_time' => $shiftEndTime,
            'shift_late_tolerance_minutes' => $shiftLateTolerance,
            'gps_accuracy_tolerance_meters' => $gpsAccuracyTolerance,

            // Backward compatibility aliases
            'min_members' => $minMembers,
            'timeout_minutes' => $timeout,
            'response_timeout_minutes' => $timeout,
            'max_handover' => $maxOper,
        ];
    }
}
