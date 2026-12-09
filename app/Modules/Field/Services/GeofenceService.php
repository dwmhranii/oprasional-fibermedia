<?php

namespace App\Modules\Field\Services;

use Illuminate\Validation\ValidationException;

class GeofenceService
{
    public const TICKET_TOLERANCE_METERS = 15.0;

    /**
     * Hitung status geofence:
     * - Mendukung radius ketat (misal 15 m untuk TTD BAST & Absensi Tahap 2 tiket, atau 50 m untuk kantor).
     * - Akurasi GPS yang lebih buruk dari radius ditandai "low_accuracy".
     * - Status yang valid: 'inside', 'outside', 'low_accuracy', 'unverified'.
     *
     * @param  int|float|null  $radiusMeters
     * @return array{status: string, distance_meters: float|null, radius_meters: float, accuracy: float|null}
     */
    public function evaluate(
        ?float $targetLat,
        ?float $targetLng,
        ?float $capturedLat,
        ?float $capturedLng,
        ?float $accuracy = null,
        $radiusMeters = self::TICKET_TOLERANCE_METERS
    ): array {
        $numRadius = (float) ($radiusMeters ?: 50.0);
        $effectiveRadius = ($numRadius > 0 && $numRadius <= self::TICKET_TOLERANCE_METERS)
            ? $numRadius
            : max(50.0, $numRadius);

        if (
            $targetLat === null ||
            $targetLng === null ||
            $capturedLat === null ||
            $capturedLng === null ||
            ((float) $targetLat === 0.0 && (float) $targetLng === 0.0) ||
            ((float) $capturedLat === 0.0 && (float) $capturedLng === 0.0)
        ) {
            return [
                'status' => 'unverified',
                'distance_meters' => null,
                'radius_meters' => $effectiveRadius,
                'accuracy' => $accuracy,
            ];
        }

        $distance = $this->haversineDistanceMeters($targetLat, $targetLng, $capturedLat, $capturedLng);

        // Jika akurasi GPS lebih buruk dari radius toleransi
        if ($accuracy !== null && $accuracy > $effectiveRadius) {
            return [
                'status' => 'low_accuracy',
                'distance_meters' => $distance,
                'radius_meters' => $effectiveRadius,
                'accuracy' => $accuracy,
            ];
        }

        if ($distance <= $effectiveRadius) {
            return [
                'status' => 'inside',
                'distance_meters' => $distance,
                'radius_meters' => $effectiveRadius,
                'accuracy' => $accuracy,
            ];
        }

        return [
            'status' => 'outside',
            'distance_meters' => $distance,
            'radius_meters' => $effectiveRadius,
            'accuracy' => $accuracy,
        ];
    }

    /**
     * Validasi geofence ketat untuk TTD BAST (Tahap 1) dan Absensi Foto Kunjungan (Tahap 2).
     * Wajib berada di lokasi pelanggan:
     * 1. Titik koordinat lokasi pelanggan wajib tersedia (bukan null / 0,0).
     * 2. Titik koordinat & akurasi GPS perangkat teknisi wajib tersedia.
     * 3. Jarak ke titik lokasi pelanggan <= $maxMeters (default 15 meter).
     * 4. Akurasi sinyal GPS perangkat <= $maxMeters (default 15 meter).
     *
     * @throws ValidationException
     * @return array{status: string, distance_meters: float|null, radius_meters: float, accuracy: float|null}
     */
    public function assertWithinStrictTicketGeofence(
        ?float $targetLat,
        ?float $targetLng,
        ?float $capturedLat,
        ?float $capturedLng,
        ?float $accuracy,
        float $maxMeters = self::TICKET_TOLERANCE_METERS
    ): array {
        if ($targetLat === null || $targetLng === null || ($targetLat === 0.0 && $targetLng === 0.0)) {
            throw ValidationException::withMessages([
                'geofence' => [
                    'Titik koordinat lokasi (Maps) pelanggan belum terdaftar pada tiket ini. Harap lengkapi titik lokasi pelanggan terlebih dahulu.',
                ],
            ]);
        }

        if ($capturedLat === null || $capturedLng === null || ($capturedLat === 0.0 && $capturedLng === 0.0)) {
            throw ValidationException::withMessages([
                'latitude' => [
                    'Koordinat GPS perangkat teknisi tidak terdeteksi. Pastikan GPS aktif dan berada di lokasi pelanggan (maksimal '.(int) $maxMeters.' meter).',
                ],
            ]);
        }

        if ($accuracy === null || $accuracy <= 0) {
            throw ValidationException::withMessages([
                'accuracy' => [
                    'Akurasi sinyal GPS perangkat wajib disertakan (maksimal ±'.(int) $maxMeters.' meter).',
                ],
            ]);
        }

        $evaluation = $this->evaluate($targetLat, $targetLng, $capturedLat, $capturedLng, $accuracy, $maxMeters);
        $distFormatted = $evaluation['distance_meters'] !== null ? round((float) $evaluation['distance_meters'], 1) : '-';
        $accFormatted = round($accuracy, 1);

        if ($evaluation['status'] === 'outside' || ($evaluation['distance_meters'] !== null && $evaluation['distance_meters'] > $maxMeters)) {
            throw ValidationException::withMessages([
                'geofence' => [
                    "Tidak dapat memproses di luar lokasi pelanggan. Jarak Anda saat ini {$distFormatted}m (batas toleransi maksimal ".(int) $maxMeters.'m).',
                ],
            ]);
        }

        if ($evaluation['status'] === 'low_accuracy' || $accuracy > $maxMeters) {
            throw ValidationException::withMessages([
                'accuracy' => [
                    "Akurasi sinyal GPS perangkat terlalu lemah (±{$accFormatted}m). Wajib akurasi GPS ≤ ".(int) $maxMeters.'m dan jarak ≤ '.(int) $maxMeters.'m di lokasi pelanggan.',
                ],
            ]);
        }

        return $evaluation;
    }

    /**
     * Haversine formula in meters.
     */
    public function haversineDistanceMeters(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadius = 6371000; // in meters
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat / 2) * sin($dLat / 2) +
             cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
             sin($dLon / 2) * sin($dLon / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return round($earthRadius * $c, 2);
    }
}
