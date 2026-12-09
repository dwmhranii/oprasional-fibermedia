<?php

namespace App\Services;

use App\Models\Complaint;
use App\Models\DispatchSetting;
use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class WorkOrderService
{
    /**
     * Cek apakah pemeriksaan QA/PIC diaktifkan dalam konfigurasi dispatch.
     */
    public function isQaCheckingEnabled(): bool
    {
        try {
            return (bool) (DispatchSetting::getEffective()['qa_checking_enabled'] ?? true);
        } catch (\Throwable) {
            return true;
        }
    }

    /**
     * Dapatkan timeout penerimaan dispatch dalam menit (default: 15).
     */
    public function getAcceptTimeoutMinutes(): int
    {
        $setting = DB::table('dispatch_settings')
            ->where('key', 'accept_timeout_menit')
            ->value('value');

        return $setting !== null ? (int) json_decode($setting, true) : 15;
    }

    /**
     * Ambil feed Work Order gabungan (PSB + Komplain) untuk teknisi atau admin.
     * Tab:
     * - all (Semua)
     * - unassigned (Belum Ditugaskan)
     * - in_progress (Dikerjakan - tim langsung menerima saat ditugaskan)
     * - needs_review (Perlu Ditinjau)
     * - completed (Selesai)
     */
    public function getTechnicianWorkOrders(User $user, array $filters = []): Collection
    {
        $isPrivileged = $user->can('workorders.view');
        $team = $user->team;
        $teamId = $user->team_id;
        $userId = $user->id;

        $typeFilter = $filters['type'] ?? 'all';
        $tabFilter = $filters['tab'] ?? ($filters['status'] ?? 'all');
        $search = $filters['search'] ?? null;
        $dateFilter = $filters['date'] ?? null;
        $timeoutMinutes = $this->getAcceptTimeoutMinutes();
        $qaCheckingEnabled = $this->isQaCheckingEnabled();

        // Pemetaan Tim untuk QA/PIC (PRD v1.4)
        $isQaUser = $user->hasRole(['QA', 'QA/PIC', 'qa', 'pic']);
        $isAdminViewer = ($isPrivileged || $user->hasRole(['Admin', 'Admin/CS', 'Superadmin', 'superadmin', 'Dispatch'])) && ! $isQaUser;
        $qaMappedTeamIds = [];
        if ($isQaUser) {
            $qaMappedTeamIds = \App\Models\QaTeamMapping::where('qa_user_id', $user->id)->pluck('team_id')->toArray();
        }

        $allWorkOrders = collect();

        // 1. Ambil Tasks (PSB)
        if ($typeFilter === 'all' || $typeFilter === 'psb') {
            $taskQuery = Task::with(['provisioning.submission', 'assignments.user', 'assignedTeam', 'phase2Requirements', 'ticketAttendances']);

            if (! $isPrivileged) {
                $taskQuery->where(function ($q) use ($team, $teamId, $userId) {
                    if ($teamId) {
                        $q->where('assigned_team_id', $teamId);
                    }
                    if ($team) {
                        $q->orWhere('assigned_team', $team)
                            ->orWhere('assigned_team_id', function ($sub) use ($team) {
                                $sub->select('id')->from('teams')->where('name', $team)->limit(1);
                            });
                    }
                    $q->orWhere('teknisi_id', $userId)
                        ->orWhereHas('assignments', fn ($sub) => $sub->where('user_id', $userId));
                });
            } else {
                if ($isQaUser && ! empty($qaMappedTeamIds)) {
                    $taskQuery->whereIn('assigned_team_id', $qaMappedTeamIds);
                }
                if (! empty($filters['team']) && $filters['team'] !== 'all') {
                    $taskQuery->where(function ($q) use ($filters) {
                        $q->where('assigned_team', $filters['team'])
                            ->orWhere('assigned_team_id', $filters['team']);
                    });
                }
            }

            if ($dateFilter) {
                $taskQuery->whereDate('created_at', $dateFilter);
            }

            $tasks = $taskQuery->latest('updated_at')->get();

            foreach ($tasks as $task) {
                $submission = $task->provisioning?->submission;
                if ($search && $submission) {
                    $s = strtolower($search);
                    $match = str_contains(strtolower($task->task_number ?? ''), $s) ||
                             str_contains(strtolower($submission->customer_name ?? ''), $s) ||
                             str_contains(strtolower($submission->customer_phone ?? ''), $s) ||
                             str_contains(strtolower($submission->address ?? ''), $s);
                    if (! $match) {
                        continue;
                    }
                }

                $allWorkOrders->push($this->formatTaskAsWorkOrder($task, $timeoutMinutes, $isAdminViewer, $qaCheckingEnabled));
            }
        }

        // 2. Ambil Complaints (Gangguan)
        if ($typeFilter === 'all' || $typeFilter === 'complaint') {
            $complaintQuery = Complaint::with(['customer', 'attendances.technician', 'currentAssignment.technician', 'assignedTeam', 'evidence', 'phase2Requirements', 'ticketAttendances']);

            if (! $isPrivileged) {
                $complaintQuery->where(function ($q) use ($team, $teamId, $userId) {
                    if ($teamId) {
                        $q->where('assigned_team_id', $teamId);
                    }
                    if ($team) {
                        $q->orWhere('assigned_team_id', function ($sub) use ($team) {
                            $sub->select('id')->from('teams')->where('name', $team)->limit(1);
                        });
                    }
                    $q->orWhereHas('currentAssignment', function ($sub) use ($userId) {
                        $sub->where('technician_id', $userId);
                    });
                });
            } else {
                if ($isQaUser && ! empty($qaMappedTeamIds)) {
                    $complaintQuery->whereIn('assigned_team_id', $qaMappedTeamIds);
                }
                if (! empty($filters['team']) && $filters['team'] !== 'all') {
                    $complaintQuery->where(function ($q) use ($filters) {
                        if (is_numeric($filters['team'])) {
                            $q->where('assigned_team_id', $filters['team']);
                        } else {
                            $q->where('assigned_team_id', function ($sub) use ($filters) {
                                $sub->select('id')->from('teams')->where('name', $filters['team'])->limit(1);
                            });
                        }
                    });
                }
            }

            if ($dateFilter) {
                $complaintQuery->whereDate('created_at', $dateFilter);
            }

            $complaints = $complaintQuery->latest('updated_at')->get();

            foreach ($complaints as $complaint) {
                if ($search) {
                    $s = strtolower($search);
                    $match = str_contains(strtolower($complaint->ticket_number ?? ''), $s) ||
                             str_contains(strtolower($complaint->customer_name ?? ''), $s) ||
                             str_contains(strtolower($complaint->customer_phone ?? ''), $s) ||
                             str_contains(strtolower($complaint->subject ?? ''), $s) ||
                             str_contains(strtolower($complaint->customer_address ?? ''), $s);
                    if (! $match) {
                        continue;
                    }
                }

                $allWorkOrders->push($this->formatComplaintAsWorkOrder($complaint, $timeoutMinutes, $isAdminViewer, $qaCheckingEnabled));
            }
        }

        // Saring berdasarkan Tab Status Siklus Hidup
        if ($tabFilter && $tabFilter !== 'all') {
            $allWorkOrders = $allWorkOrders->filter(function ($item) use ($tabFilter, $isAdminViewer) {
                if ($tabFilter === 'needs_review') {
                    return $isAdminViewer
                        ? $item['lifecycle_stage'] === TicketLifecycleService::STAGE_ADMIN_APPROVAL
                        : in_array($item['lifecycle_stage'], [
                            TicketLifecycleService::STAGE_QA_REVIEW,
                            TicketLifecycleService::STAGE_ADMIN_APPROVAL,
                        ], true);
                }

                return $item['lifecycle_stage'] === $tabFilter || $item['tab_category'] === $tabFilter;
            });
        }

        // Urutkan berdasarkan tingkat urgensi
        return $allWorkOrders->sortBy('urgency_rank')->values();
    }

    private function isAdminViewerUser(User $user): bool
    {
        $isPrivileged = $user->can('workorders.view');
        $isQaUser = $user->hasRole(['QA', 'QA/PIC', 'qa', 'pic']);

        return ($isPrivileged || $user->hasRole(['Admin', 'Admin/CS', 'Superadmin', 'superadmin', 'Dispatch'])) && ! $isQaUser;
    }

    /**
     * Hitung total tiket per tab status siklus hidup untuk badge tab & KPI frontend.
     */
    public function getWorkOrderCounts(User $user, array $filters = []): array
    {
        $all = $this->getTechnicianWorkOrders($user, array_merge($filters, ['tab' => 'all']));
        $qaReview = $all->where('lifecycle_stage', TicketLifecycleService::STAGE_QA_REVIEW)->count();
        $adminApproval = $all->where('lifecycle_stage', TicketLifecycleService::STAGE_ADMIN_APPROVAL)->count();
        $isAdminViewer = $this->isAdminViewerUser($user);

        return [
            'all' => $all->count(),
            'unassigned' => $all->where('lifecycle_stage', TicketLifecycleService::STAGE_UNASSIGNED)->count(),
            'waiting_acceptance' => 0,
            'in_progress' => $all->where('lifecycle_stage', TicketLifecycleService::STAGE_IN_PROGRESS)->count(),
            'pending_customer' => $all->where('lifecycle_stage', TicketLifecycleService::STAGE_PENDING_CUSTOMER)->count(),
            'qa_review' => $qaReview,
            'admin_approval' => $adminApproval,
            'needs_review' => $isAdminViewer ? $adminApproval : ($qaReview + $adminApproval),
            'completed' => $all->where('lifecycle_stage', TicketLifecycleService::STAGE_COMPLETED)->count(),
            'cancelled' => $all->where('lifecycle_stage', TicketLifecycleService::STAGE_CANCELLED)->count(),
            'sla_breached' => $all->where('is_sla_breached', true)->count(),
        ];
    }

    /**
     * Normalisasi Task (PSB) ke format WorkOrder standar.
     */
    private function formatTaskAsWorkOrder(Task $task, int $timeoutMinutes = 15, bool $isAdminViewer = false, bool $qaCheckingEnabled = true): array
    {
        $submission = $task->provisioning?->submission;
        $statusVal = $task->status?->value ?? (string) $task->status;

        $lifecycleService = app(TicketLifecycleService::class);
        $lifecycle = $lifecycleService->classify($task, $qaCheckingEnabled);
        $isPhase2Done = $lifecycleService->isPhase2Completed($task);
        $isAdminFinalized = (bool) $lifecycle['is_admin_finalized'];
        $tabCategory = $lifecycle['lifecycle_stage'];

        // Tidak ada hitung mundur oper otomatis karena tiket langsung diterima oleh tim
        $autoReassignDueAt = null;

        $urgencyRank = match ($statusVal) {
            'in_progress' => 2,
            'on_the_way' => 3,
            'phase_1_submitted' => 4,
            default => 5,
        };

        $taskAttendances = $task->ticketAttendances()->with('selfieMedia')->get()->keyBy('user_id');

        return [
            'id' => 'WO-TSK-'.$task->id,
            'raw_id' => $task->id,
            'type' => 'psb',
            'type_label' => 'Pasang Baru (PSB)',
            'ticket_number' => $task->task_number ?? ($submission?->registration_number ?? 'TSK-'.$task->id),
            'title' => 'Instalasi PSB — '.($submission?->package_name ?? 'Internet Fibermedia'),
            'category' => 'installation',
            'customer_name' => $submission?->customer_name ?? 'Pelanggan PSB',
            'customer_code' => $submission?->customer_code ?? ('FM-'.$task->id),
            'customer_phone' => $submission?->phone ?? $submission?->customer_phone ?? '-',
            'customer_address' => $submission?->address ?? '-',
            'area' => $submission?->area ?? ($submission?->village ? "{$submission->village}, {$submission->district}" : 'Malang Raya'),
            'latitude' => $submission?->lat ? (float) $submission->lat : ($task->latitude ? (float) $task->latitude : null),
            'longitude' => $submission?->lng ? (float) $submission->lng : ($task->longitude ? (float) $task->longitude : null),
            'coordinates' => [
                'lat' => $submission?->lat ? (float) $submission->lat : ($task->latitude ? (float) $task->latitude : null),
                'lng' => $submission?->lng ? (float) $submission->lng : ($task->longitude ? (float) $task->longitude : null),
            ],
            'odp_name' => $task->odp_name ?? $task->provisioning?->odp ?? 'ODP-BLW-01',
            'odp_port' => (int) ($task->odp_port ?? 1),
            'priority' => 'medium',
            'status' => $statusVal,
            'is_admin_finalized' => $isAdminFinalized,
            'tab_category' => $tabCategory,
            'lifecycle_stage' => $lifecycle['lifecycle_stage'],
            'lifecycle_label' => $lifecycle['lifecycle_label'],
            'review_tier' => $lifecycle['review_tier'],
            'is_rework' => $lifecycle['is_rework'],
            'is_flagged' => $lifecycle['is_flagged'],
            'is_qa_waiting' => $lifecycle['is_qa_waiting'],
            'review_status' => $task->review_status ?? 'none',
            'review_flags' => $task->review_flags ?? [],
            'qa_submitted_at' => $task->qa_submitted_at?->toIso8601String(),
            'qa_deadline_at' => $task->qa_deadline_at?->toIso8601String(),
            'qa_bypassed_timeout' => (bool) $task->qa_bypassed_timeout,
            'is_qa_expired' => $lifecycle['is_qa_expired'],
            'assigned_team' => $task->assignedTeam?->name ?? $task->assigned_team ?? 'Belum Ditugaskan',
            'assigned_team_id' => $task->assigned_team_id,
            'assigned_at' => $task->assigned_at?->toIso8601String(),
            'can_modify_assignment' => app(\App\Modules\Dispatch\Services\DispatchService::class)->canModifyAssignment($task),
            'auto_reassign_due_at' => $autoReassignDueAt,
            'is_two_phase' => true,
            'phase_1_done' => (bool) ($task->phase_1_submitted_at || ($task->customer_signature_path && isset($task->photos['after']))),
            'phase_2_done' => $isPhase2Done,
            'photo_before_url' => $task->media()->where('kind', 'before')->latest('id')->first()?->url ?? ($task->photos['before'] ?? null),
            'photo_after_url' => $task->media()->where('kind', 'after')->latest('id')->first()?->url ?? ($task->photos['after'] ?? null),
            'customer_signature_url' => $task->media()->where('kind', 'signature')->latest('id')->first()?->url ?? ($task->customer_signature_path ? \Illuminate\Support\Facades\Storage::url($task->customer_signature_path) : null),
            'phase1_data' => ($task->phase_1_submitted_at || $task->customer_signature_path) ? [
                'photo_before' => $task->media()->where('kind', 'before')->latest('id')->first()?->url ?? ($task->photos['before'] ?? ''),
                'photo_after' => $task->media()->where('kind', 'after')->latest('id')->first()?->url ?? ($task->photos['after'] ?? ''),
                'customer_signature' => $task->media()->where('kind', 'signature')->latest('id')->first()?->url ?? ($task->customer_signature_path ? \Illuminate\Support\Facades\Storage::url($task->customer_signature_path) : ''),
                'notes' => $task->completion_notes ?? '',
            ] : null,
            'phase2_requirements' => $task->phase2Requirements()->with('user')->get()->map(function ($r) use ($taskAttendances) {
                $att = $taskAttendances->get($r->user_id);
                return [
                    'user_id' => $r->user_id,
                    'user_name' => $r->user?->name ?? 'Teknisi',
                    'completed_at' => $r->completed_at?->toIso8601String() ?? $att?->captured_at?->toIso8601String(),
                    'waived' => (bool) $r->waived_by_id,
                    'waive_reason' => $r->waive_reason,
                    'selfie_url' => $att?->selfieMedia?->url,
                    'distance_meters' => $att ? (float) $att->distance_meters : null,
                    'geofence_status' => $att?->geofence_status,
                ];
            })->toArray(),
            'sla_due_at' => null,
            'sla_due_timestamp' => PHP_INT_MAX,
            'is_sla_breached' => false,
            'is_paused' => false,
            'sla_paused_at' => null,
            'pause_reason' => null,
            'created_at' => $task->created_at?->toIso8601String(),
            'updated_at' => $task->updated_at?->toIso8601String(),
            'urgency_rank' => $urgencyRank,
        ];
    }

    /**
     * Normalisasi Complaint (Gangguan) ke format WorkOrder standar.
     */
    private function formatComplaintAsWorkOrder(Complaint $complaint, int $timeoutMinutes = 15, bool $isAdminViewer = false, bool $qaCheckingEnabled = true): array
    {
        $statusVal = $complaint->status?->value ?? (string) $complaint->status;
        $priorityVal = $complaint->priority?->value ?? (string) $complaint->priority;

        // Deteksi sub-status teknisi lapangan saat tiket sedang dikerjakan (on_the_way / arrived)
        if ($statusVal === 'in_progress') {
            $latestLogAction = $complaint->logs()->latest('id')->value('action');
            if ($latestLogAction === 'on_the_way') {
                $statusVal = 'on_the_way';
            } elseif ($latestLogAction === 'arrived') {
                $statusVal = 'arrived';
            }
        }

        $lifecycleService = app(TicketLifecycleService::class);
        $lifecycle = $lifecycleService->classify($complaint, $qaCheckingEnabled);
        $isPhase2Done = $lifecycleService->isPhase2Completed($complaint);
        $isAdminFinalized = (bool) $lifecycle['is_admin_finalized'];
        $isQaExpired = (bool) $lifecycle['is_qa_expired'];

        $isPaused = (bool) $lifecycle['is_sla_paused'];
        $pauseReason = $lifecycle['sla_pause_reason_type'] === 'validation'
            ? 'Menunggu Validasi QA/Admin'
            : ($complaint->status_reason ?? 'Menunggu Pelanggan');

        $tabCategory = $lifecycle['lifecycle_stage'];

        // Tidak ada hitung mundur oper otomatis karena tiket langsung diterima oleh tim
        $autoReassignDueAt = null;

        $urgencyRank = match ($priorityVal) {
            'critical' => 1,
            'high' => 2,
            'medium' => 3,
            default => 4,
        };

        if ($statusVal === 'in_progress') {
            $urgencyRank -= 0.5;
        }

        $dueTs = $complaint->sla_resolve_due_at ? $complaint->sla_resolve_due_at->timestamp : PHP_INT_MAX;

        $complaintAttendances = $complaint->ticketAttendances()->with('selfieMedia')->get()->keyBy('user_id');

        return [
            'id' => 'WO-CMP-'.$complaint->id,
            'raw_id' => $complaint->id,
            'type' => 'complaint',
            'type_label' => 'Gangguan (Komplain)',
            'ticket_number' => $complaint->ticket_number,
            'title' => $complaint->subject ?? 'Gangguan Layanan Internet',
            'category' => $complaint->category?->value ?? (string) $complaint->category,
            'customer_name' => $complaint->customer_name,
            'customer_code' => $complaint->customer?->customer_code ?? ($complaint->customer_id ? 'FM-'.$complaint->customer_id : '-'),
            'customer_phone' => $complaint->customer_phone,
            'customer_address' => $complaint->customer_address,
            'area' => $complaint->area,
            'latitude' => $complaint->customer_lat ? (float) $complaint->customer_lat : ($complaint->customer?->latitude ? (float) $complaint->customer->latitude : null),
            'longitude' => $complaint->customer_lng ? (float) $complaint->customer_lng : ($complaint->customer?->longitude ? (float) $complaint->customer->longitude : null),
            'coordinates' => [
                'lat' => $complaint->customer_lat ? (float) $complaint->customer_lat : ($complaint->customer?->latitude ? (float) $complaint->customer->latitude : null),
                'lng' => $complaint->customer_lng ? (float) $complaint->customer_lng : ($complaint->customer?->longitude ? (float) $complaint->customer->longitude : null),
            ],
            'odp_name' => $complaint->odp_name ?? $complaint->customer?->odp?->name ?? 'ODP-BLW-01',
            'odp_port' => (int) ($complaint->odp_port ?? $complaint->customer?->odp_port ?? 1),
            'priority' => $priorityVal,
            'status' => $statusVal,
            'is_admin_finalized' => $isAdminFinalized,
            'tab_category' => $tabCategory,
            'lifecycle_stage' => $lifecycle['lifecycle_stage'],
            'lifecycle_label' => $lifecycle['lifecycle_label'],
            'review_tier' => $lifecycle['review_tier'],
            'is_rework' => $lifecycle['is_rework'],
            'is_flagged' => $lifecycle['is_flagged'],
            'is_qa_waiting' => $lifecycle['is_qa_waiting'],
            'sla_pause_reason_type' => $lifecycle['sla_pause_reason_type'],
            'review_status' => $complaint->review_status ?? 'none',
            'review_flags' => $complaint->review_flags ?? [],
            'qa_submitted_at' => $complaint->qa_submitted_at?->toIso8601String(),
            'qa_deadline_at' => $complaint->qa_deadline_at?->toIso8601String(),
            'qa_bypassed_timeout' => (bool) $complaint->qa_bypassed_timeout,
            'is_qa_expired' => $isQaExpired,
            'assigned_team' => $complaint->assigned_team ?? ($complaint->assignedTeam()->first()?->name ?? 'Belum Ditugaskan'),
            'assigned_team_id' => $complaint->assigned_team_id,
            'assigned_at' => $complaint->assigned_at?->toIso8601String(),
            'can_modify_assignment' => app(\App\Modules\Dispatch\Services\DispatchService::class)->canModifyAssignment($complaint),
            'auto_reassign_due_at' => $autoReassignDueAt,
            'is_two_phase' => true,
            'phase_1_done' => (bool) ($complaint->phase_1_completed_at || $complaint->evidence),
            'phase_2_done' => $isPhase2Done,
            'photo_before_url' => $complaint->media()->where('kind', 'before')->latest('id')->first()?->url,
            'photo_after_url' => $complaint->media()->where('kind', 'after')->latest('id')->first()?->url,
            'customer_signature_url' => $complaint->media()->where('kind', 'signature')->latest('id')->first()?->url,
            'phase1_data' => ($complaint->phase_1_completed_at || $complaint->evidence) ? [
                'photo_before' => $complaint->media()->where('kind', 'before')->latest('id')->first()?->url ?? '',
                'photo_after' => $complaint->media()->where('kind', 'after')->latest('id')->first()?->url ?? '',
                'customer_signature' => $complaint->media()->where('kind', 'signature')->latest('id')->first()?->url ?? '',
                'notes' => $complaint->completion_notes ?? '',
            ] : null,
            'phase2_requirements' => $complaint->phase2Requirements()->with('user')->get()->map(function ($r) use ($complaintAttendances) {
                $att = $complaintAttendances->get($r->user_id);
                return [
                    'user_id' => $r->user_id,
                    'user_name' => $r->user?->name ?? 'Teknisi',
                    'completed_at' => $r->completed_at?->toIso8601String() ?? $att?->captured_at?->toIso8601String(),
                    'waived' => (bool) $r->waived_by_id,
                    'waive_reason' => $r->waive_reason,
                    'selfie_url' => $att?->selfieMedia?->url,
                    'distance_meters' => $att ? (float) $att->distance_meters : null,
                    'geofence_status' => $att?->geofence_status,
                ];
            })->toArray(),
            'sla_due_at' => $complaint->sla_resolve_due_at?->toIso8601String(),
            'sla_due_timestamp' => $dueTs,
            'is_sla_breached' => (bool) $complaint->is_sla_breached,
            'is_paused' => $isPaused,
            'sla_paused_at' => $complaint->sla_paused_at?->toIso8601String(),
            'pause_reason' => $pauseReason,
            'created_at' => $complaint->created_at?->toIso8601String(),
            'updated_at' => $complaint->updated_at?->toIso8601String(),
            'urgency_rank' => $urgencyRank,
        ];
    }
}
