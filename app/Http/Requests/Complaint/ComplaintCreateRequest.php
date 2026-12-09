<?php

namespace App\Http\Requests\Complaint;

use App\Models\Customer;
use Illuminate\Foundation\Http\FormRequest;

class ComplaintCreateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $lat = $this->input('customer_lat');
        $lng = $this->input('customer_lng');

        // Ekstrak dari maps_url jika dikirimkan
        if ((empty($lat) || empty($lng)) && $this->filled('maps_url')) {
            $parsed = self::extractCoordinatesFromMapsUrl((string) $this->input('maps_url'));
            if ($parsed) {
                $lat = $parsed['lat'];
                $lng = $parsed['lng'];
            }
        }

        // Ambil dari data pelanggan terdaftar jika belum dikirim eksplisit
        if (empty($lat) || empty($lng)) {
            $customer = null;
            if ($this->filled('customer_id')) {
                $customer = Customer::find($this->input('customer_id'));
            } elseif ($this->filled('customer_code')) {
                $customer = Customer::where('customer_code', $this->input('customer_code'))->first();
            } elseif ($this->filled('customer_phone')) {
                $phone = (string) $this->input('customer_phone');
                $customer = Customer::where('phone', $phone)->orWhere('phone_normalized', $phone)->first();
            }

            if ($customer && ! empty($customer->latitude) && ! empty($customer->longitude)) {
                $lat = $lat ?: $customer->latitude;
                $lng = $lng ?: $customer->longitude;
            }
        }

        if ($lat !== null && $lat !== '') {
            $this->merge(['customer_lat' => $lat]);
        }
        if ($lng !== null && $lng !== '') {
            $this->merge(['customer_lng' => $lng]);
        }
    }

    /**
     * @return array{lat: float, lng: float}|null
     */
    public static function extractCoordinatesFromMapsUrl(string $url): ?array
    {
        $decoded = urldecode(trim($url));
        $patterns = [
            '/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i',
            '/(?:[?&](?:q|ll|query|center|destination)=)(?:loc:)?\s*(-?\d+(?:\.\d+)?)\s*[,+]\s*(-?\d+(?:\.\d+)?)/i',
            '/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/',
            '/(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{2,3}\.\d{3,})/',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $decoded, $m)) {
                $lat = (float) $m[1];
                $lng = (float) $m[2];
                if ($lat >= -90 && $lat <= 90 && $lng >= -180 && $lng <= 180 && ($lat !== 0.0 || $lng !== 0.0)) {
                    return ['lat' => $lat, 'lng' => $lng];
                }
            }
        }

        return null;
    }

    public function rules(): array
    {
        return [
            'customer_id' => 'nullable|integer|exists:customers,id',
            'customer_name' => 'required|string|max:255',
            'customer_phone' => 'required|string|regex:/^[0-9]+$/|min:9|max:14',
            'customer_code' => 'nullable|string|max:50',
            'customer_address' => 'required|string',
            'customer_lat' => ['required', 'numeric', 'between:-90,90', 'not_in:0'],
            'customer_lng' => ['required', 'numeric', 'between:-180,180', 'not_in:0'],
            'area' => 'required|string|max:100',
            'complaint_type_id' => 'nullable|integer|exists:complaint_types,id',
            'category' => 'required|string|max:100',
            'subject' => 'required|string|max:255',
            'description' => 'required|string',
            'priority' => 'required|in:low,medium,high,critical',
            'whatsapp_message' => 'nullable|string',
            'attachments' => 'required|array|min:1|max:5',
            'attachments.*' => 'file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
            'link_to_incident' => 'nullable|boolean',
            'incident_id' => 'nullable|integer',
        ];
    }

    public function messages(): array
    {
        return [
            'customer_phone.required' => 'Nomor WhatsApp wajib diisi.',
            'customer_phone.regex' => 'Nomor WhatsApp hanya boleh berupa angka.',
            'customer_phone.min' => 'Nomor WhatsApp minimal 9 digit.',
            'customer_phone.max' => 'Nomor WhatsApp maksimal 14 digit.',
            'customer_lat.required' => 'Titik koordinat lokasi (Maps) pelanggan wajib diisi sebelum membuat tiket.',
            'customer_lat.not_in' => 'Titik koordinat lokasi (Maps) pelanggan tidak valid.',
            'customer_lng.required' => 'Titik koordinat lokasi (Maps) pelanggan wajib diisi sebelum membuat tiket.',
            'customer_lng.not_in' => 'Titik koordinat lokasi (Maps) pelanggan tidak valid.',
            'attachments.required' => 'Lampiran tangkapan layar (screenshot)/foto bukti wajib diunggah minimal 1 file.',
            'attachments.min' => 'Lampiran tangkapan layar (screenshot)/foto bukti wajib diunggah minimal 1 file.',
            'attachments.max' => 'Lampiran maksimal 5 file.',
        ];
    }
}
