<?php

namespace App\Enums;

enum SubmissionStatus: string
{
    case PENDING = 'pending';
    case PENDING_VALIDATION = 'pending_validation'; // Resubmitted after need_info; awaiting admin re-review
    case NEED_INFO = 'need_info';
    case APPROVED = 'approved';
    case REJECTED = 'rejected';
    case COMPLETED = 'completed';
    case WAITING_PROVISIONING = 'menunggu_provisioning';
    case REJECTED_REVISION = 'ditolak_revisi';
    case REJECTED_NO_NETWORK = 'ditolak_tanpa_jaringan';

    public function label(): string
    {
        return match ($this) {
            self::PENDING => 'Menunggu Validasi',
            self::PENDING_VALIDATION => 'Menunggu Validasi Ulang',
            self::NEED_INFO => 'Perlu Info Tambahan',
            self::APPROVED => 'Disetujui',
            self::REJECTED => 'Ditolak',
            self::COMPLETED => 'Selesai Dipasang',
            self::WAITING_PROVISIONING => 'Menunggu Provisioning BRAS',
            self::REJECTED_REVISION => 'Ditolak (Perlu Revisi)',
            self::REJECTED_NO_NETWORK => 'Ditolak (Tanpa Jaringan)',
        };
    }

    public static function options(): array
    {
        return array_map(fn (self $case) => [
            'value' => $case->value,
            'label' => $case->label(),
        ], self::cases());
    }
}

