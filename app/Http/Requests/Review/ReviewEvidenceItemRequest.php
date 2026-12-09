<?php

namespace App\Http\Requests\Review;

use Illuminate\Foundation\Http\FormRequest;

class ReviewEvidenceItemRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && ($user->can('tickets.review') || $user->can('complaints.review'));
    }

    protected function prepareForValidation(): void
    {
        if (! $this->has('item_keys') && $this->filled('item_key')) {
            $this->merge([
                'item_keys' => [(string) $this->input('item_key')],
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'item_keys' => 'required|array|min:1',
            'item_keys.*' => 'required|string|max:120',
            'decision' => 'required|string|in:approved,rejected,pending',
            'note' => 'required_if:decision,rejected|nullable|string|min:5|max:1000',
        ];
    }

    public function messages(): array
    {
        return [
            'item_keys.required' => 'Minimal satu item bukti wajib dipilih untuk ditinjau.',
            'item_keys.array' => 'Daftar item bukti harus berupa array.',
            'item_keys.min' => 'Minimal satu item bukti wajib dipilih untuk ditinjau.',
            'item_keys.*.required' => 'Kunci item bukti tidak boleh kosong.',
            'item_keys.*.string' => 'Kunci item bukti harus berupa teks.',
            'item_keys.*.max' => 'Kunci item bukti maksimal 120 karakter.',
            'decision.required' => 'Keputusan tinjauan bukti wajib dipilih.',
            'decision.in' => 'Keputusan tinjauan bukti harus berupa Disetujui, Ditolak, atau Menunggu.',
            'note.required_if' => 'Alasan penolakan wajib diisi saat menolak bukti.',
            'note.min' => 'Alasan penolakan atau catatan minimal 5 karakter.',
            'note.max' => 'Catatan tinjauan maksimal 1000 karakter.',
        ];
    }
}
