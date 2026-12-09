<?php

namespace App\Notifications;

use App\Models\SubmissionDocument;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class DocumentReviewNotification extends Notification
{
    use Queueable;

    public $document;

    /**
     * Create a new notification instance.
     */
    public function __construct(SubmissionDocument $document)
    {
        $this->document = $document;
    }

    /**
     * Get the notification's delivery channels.
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification.
     */
    public function toArray(object $notifiable): array
    {
        $statusMap = [
            'rejected' => 'Ditolak',
            'needs_revision' => 'Perlu Revisi',
            'approved' => 'Diterima',
        ];
        $humanStatus = $statusMap[$this->document->status] ?? 'Ditinjau';
        $docLabels = [
            'ktp' => 'Foto KTP',
            'kk' => 'Kartu Keluarga (KK)',
            'rumah' => 'Foto Rumah',
            'lainnya' => 'Dokumen Lainnya',
        ];
        $docLabel = $docLabels[$this->document->document_type] ?? strtoupper((string) $this->document->document_type);
        $notes = $this->document->reviews()->latest()->first()?->review_notes;
        $subNumber = $this->document->submission?->submission_number ?? "#{$this->document->submission_id}";
        $message = "Berkas {$docLabel} pada pengajuan {$subNumber} berstatus {$humanStatus}.";
        if ($notes) {
            $message .= " Catatan: {$notes}";
        }

        return [
            'type' => 'document_review',
            'title' => 'Tinjauan Berkas Pengajuan PSB',
            'submission_id' => $this->document->submission_id,
            'document_id' => $this->document->id,
            'document_type' => $this->document->document_type,
            'status' => $this->document->status,
            'message' => $message,
            'notes' => $notes,
            'url' => '/pwa?tab=sales',
        ];
    }
}
