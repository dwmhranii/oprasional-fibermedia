<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class TaskReworkNotification extends Notification
{
    use Queueable;

    public function __construct(
        protected string $ticketNumber,
        protected string $reason,
        protected ?int $ticketId = null,
        protected string $ticketType = 'psb',
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'task_rework',
            'title' => 'Perbaikan Ulang (Rework) Diperlukan',
            'ticket_number' => $this->ticketNumber,
            'ticket_id' => $this->ticketId,
            'ticket_type' => $this->ticketType,
            'task_id' => $this->ticketType === 'psb' ? $this->ticketId : null,
            'complaint_id' => $this->ticketType === 'complaint' ? $this->ticketId : null,
            'reason' => $this->reason,
            'message' => "Tiket {$this->ticketNumber} diminta perbaikan ulang: {$this->reason}",
            'url' => '/pwa?tab=tugas',
        ];
    }
}
