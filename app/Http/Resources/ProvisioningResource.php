<?php

namespace App\Http\Resources;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProvisioningResource extends JsonResource
{
    private function formatDate($date): ?string
    {
        return $date ? Carbon::parse($date)->setTimezone('Asia/Jakarta')->toIso8601String() : null;
    }

    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $provData = $this->bfass_response['activation_details'] ?? $this->bfass_response['manual_provisioning'] ?? [];
        $lifecycleService = app(\App\Services\TicketLifecycleService::class);
        $qaEnabled = $lifecycleService->isQaCheckingEnabled();
        $primaryTask = $this->relationLoaded('tasks') ? $this->tasks->first() : $this->tasks()->first();
        $primaryLifecycle = $primaryTask ? $lifecycleService->classify($primaryTask, $qaEnabled) : null;

        return [
            'id' => $this->id,
            'provisioning_number' => $this->provisioning_number,
            'submission_id' => $this->submission_id,
            'bfass_username' => $this->bfass_username ?? $provData['pppoe_username'] ?? $provData['username'] ?? null,
            'bfass_password' => $this->bfass_password ?? $provData['pppoe_password'] ?? $provData['password'] ?? null,
            'service_type' => $this->service_type ?? $provData['service_name'] ?? null,
            'bandwidth_profile' => $this->bandwidth_profile ?? $provData['internet_profile'] ?? null,
            'ip_address' => $this->ip_address ?? $provData['ip_address'] ?? null,
            'olt' => $this->olt ?? $provData['olt'] ?? null,
            'pon' => $this->pon ?? $provData['pon'] ?? null,
            'onu_model' => $this->onu_model ?? $provData['onu_model'] ?? null,
            'vlan' => $this->vlan ?? $provData['vlan'] ?? null,
            'odp' => $this->odp ?? $provData['odp'] ?? $provData['port'] ?? null,
            'onu_serial_number' => $this->onu_serial_number ?? $provData['onu_serial_number'] ?? $provData['onu_sn'] ?? null,
            'notes' => $this->notes,
            'status' => $this->status,
            'bfass_status' => $this->bfass_status,
            'bfass_response' => $this->bfass_response,
            'retry_count' => $this->retry_count,
            'error_log' => $this->error_log,
            'completed_at' => $this->formatDate($this->completed_at),
            'created_at' => $this->formatDate($this->created_at),
            'updated_at' => $this->formatDate($this->updated_at),
            'submission' => $this->whenLoaded('submission', fn () => new SubmissionResource($this->submission)),
            'admin' => $this->whenLoaded('admin'),
            'tasks' => $this->whenLoaded('tasks', function () use ($lifecycleService, $qaEnabled) {
                return $this->tasks->map(function ($t) use ($lifecycleService, $qaEnabled) {
                    $team = $t->assignedTeam;
                    $technicians = $team && $team->relationLoaded('activeUsers')
                        ? $team->activeUsers->map(fn ($u) => [
                            'id' => $u->id,
                            'name' => $u->name,
                            'phone' => $u->phone,
                        ])->values()->all()
                        : [];
                    $taskLifecycle = $lifecycleService->classify($t, $qaEnabled);

                    return [
                        'id' => $t->id,
                        'task_number' => $t->task_number,
                        'status' => $t->status?->value ?? $t->status,
                        'lifecycle_stage' => $taskLifecycle['lifecycle_stage'],
                        'lifecycle_label' => $taskLifecycle['lifecycle_label'],
                        'review_tier' => $taskLifecycle['review_tier'],
                        'is_admin_finalized' => $taskLifecycle['is_admin_finalized'],
                        'is_rework' => $taskLifecycle['is_rework'],
                        'is_flagged' => $taskLifecycle['is_flagged'],
                        'is_qa_expired' => $taskLifecycle['is_qa_expired'],
                        'scheduled_date' => $t->scheduled_date,
                        'assigned_team' => $team?->name ?? $t->assigned_team,
                        'assigned_team_id' => $t->assigned_team_id,
                        'teknisi_id' => $t->teknisi_id,
                        'technicians' => $technicians,
                        'assigned_at' => $this->formatDate($t->assigned_at),
                        'accepted_at' => $this->formatDate($t->accepted_at),
                        'departed_at' => $this->formatDate($t->departed_at),
                        'arrived_at' => $this->formatDate($t->arrived_at),
                        'started_at' => $this->formatDate($t->started_at),
                        'phase_1_submitted_at' => $this->formatDate($t->phase_1_submitted_at),
                        'phase_2_completed_at' => $this->formatDate($t->phase_2_completed_at),
                        'qa_submitted_at' => $this->formatDate($t->qa_submitted_at),
                        'qa_deadline_at' => $this->formatDate($t->qa_deadline_at),
                        'qa_bypassed_timeout' => (bool) $t->qa_bypassed_timeout,
                        'reviewed_at' => $this->formatDate($t->reviewed_at),
                        'review_status' => $t->review_status,
                        'completed_at' => $this->formatDate($t->completed_at),
                        'created_at' => $this->formatDate($t->created_at),
                        'updated_at' => $this->formatDate($t->updated_at),
                    ];
                });
            }),
            'assigned_team' => $primaryTask?->assignedTeam?->name ?? $primaryTask?->assigned_team,
            'assigned_team_id' => $primaryTask?->assigned_team_id,
            'task_id' => $primaryTask?->id,
            'task_number' => $primaryTask?->task_number,
            'task_status' => $primaryTask ? ($primaryTask->status?->value ?? $primaryTask->status) : null,
            'lifecycle_stage' => $primaryLifecycle['lifecycle_stage'] ?? null,
            'lifecycle_label' => $primaryLifecycle['lifecycle_label'] ?? null,
            'review_status' => $primaryTask?->review_status ?? 'none',
            'qa_deadline_at' => $this->formatDate($primaryTask?->qa_deadline_at),
            'is_qa_expired' => $primaryLifecycle['is_qa_expired'] ?? false,
            'is_rework' => $primaryLifecycle['is_rework'] ?? false,
            'is_admin_finalized' => $primaryLifecycle['is_admin_finalized'] ?? false,
        ];
    }
}
