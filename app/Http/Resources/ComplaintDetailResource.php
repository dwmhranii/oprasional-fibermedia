<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class ComplaintDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $canViewInternalDispatch = $request->user()?->can('complaints.view') || $request->user()?->can('complaints.assign');
        $lifecycleService = app(\App\Services\TicketLifecycleService::class);
        $lifecycle = $lifecycleService->classify($this->resource);

        return [
            'id' => $this->id,
            'ticket_number' => $this->ticket_number,

            // Siklus Hidup Terpadu
            'lifecycle_stage' => $lifecycle['lifecycle_stage'],
            'lifecycle_label' => $lifecycle['lifecycle_label'],
            'review_tier' => $lifecycle['review_tier'],
            'is_admin_finalized' => $lifecycle['is_admin_finalized'],
            'is_rework' => $lifecycle['is_rework'],
            'is_flagged' => $lifecycle['is_flagged'],
            'is_qa_waiting' => $lifecycle['is_qa_waiting'],
            'is_sla_paused' => $lifecycle['is_sla_paused'],
            'sla_pause_reason_type' => $lifecycle['sla_pause_reason_type'],

            // Identitas Pelanggan
            'customer_id' => $this->customer_id,
            'customer_code' => $this->customer_code,
            'customer_name' => $this->customer_name,
            'customer_phone' => $this->customer_phone,
            'customer_address' => $this->customer_address,
            'customer_lat' => $this->customer_lat ? (float) $this->customer_lat : null,
            'customer_lng' => $this->customer_lng ? (float) $this->customer_lng : null,
            'area' => $this->area,
            'assigned_team' => $canViewInternalDispatch ? $this->assignedTeam?->name : null,
            'team_members' => $canViewInternalDispatch && $this->assignedTeam ? $this->assignedTeam->activeUsers()->get(['users.id', 'users.name', 'users.phone'])->toArray() : [],
            'whatsapp_message' => $this->whatsapp_message,
            'attachments' => $this->attachments ? array_values(array_map(fn ($p) => Storage::url($p), $this->attachments)) : [],

            // Detail Tiket
            'category' => $this->category?->value ?? $this->category,
            'subject' => $this->subject,
            'description' => $this->description,
            'status' => $this->status?->value ?? $this->status,
            'priority' => $this->priority?->value ?? $this->priority,
            'status_reason' => $this->status_reason,

            // Resolusi 2 Fase
            'phase_1_completed_at' => $this->phase_1_completed_at?->toIso8601String(),
            'phase_2_completed_at' => $this->phase_2_completed_at?->toIso8601String(),
            'all_team_members_attended' => $canViewInternalDispatch ? $this->allTeamMembersAttended() : false,
            'attendances' => $canViewInternalDispatch ? (function () {
                if ($this->relationLoaded('attendances') && $this->attendances->isNotEmpty()) {
                    return $this->attendances->map(fn ($att) => [
                        'id' => $att->id,
                        'user_id' => $att->user_id,
                        'technician_name' => $att->technician?->name,
                        'selfie_url' => $att->selfie_url,
                        'latitude' => (float) $att->latitude,
                        'longitude' => (float) $att->longitude,
                        'accuracy' => $att->accuracy ? (float) $att->accuracy : null,
                        'distance_meters' => $att->distance_meters ? (float) $att->distance_meters : null,
                        'is_within_radius' => (bool) $att->is_within_radius,
                        'clocked_at' => $att->clocked_at?->toIso8601String(),
                    ]);
                }

                $ticketAtts = $this->relationLoaded('ticketAttendances')
                    ? $this->ticketAttendances
                    : $this->ticketAttendances()->with(['user', 'selfieMedia'])->get();

                return $ticketAtts->map(fn ($att) => [
                    'id' => $att->id,
                    'user_id' => $att->user_id,
                    'technician_name' => $att->user?->name ?? 'Teknisi',
                    'selfie_url' => $att->selfieMedia?->url,
                    'latitude' => (float) $att->latitude,
                    'longitude' => (float) $att->longitude,
                    'accuracy' => $att->accuracy ? (float) $att->accuracy : null,
                    'distance_meters' => $att->distance_meters ? (float) $att->distance_meters : null,
                    'is_within_radius' => $att->geofence_status === 'inside_radius',
                    'clocked_at' => $att->captured_at?->toIso8601String(),
                ]);
            })() : [],

            // Resolusi & Verifikasi
            'resolution_type' => $this->resolution_type,
            'resolution_category' => $this->resolution_category?->value ?? $this->resolution_category,
            'verified_by_id' => $this->verified_by_id,
            'verified_by_name' => $this->whenLoaded('verifiedBy', fn () => $this->verifiedBy?->name),
            'verified_at' => $this->verified_at?->toIso8601String(),
            'verified_notes' => $this->verified_notes,

            // Validasi Lapangan QA / PIC & SLA Timeout
            'review_status' => $this->review_status ?? 'none',
            'review_flags' => $this->review_flags ?? [],
            'reviewed_by' => $this->reviewed_by,
            'reviewed_by_name' => $this->whenLoaded('reviewedBy', fn () => $this->reviewedBy?->name),
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'review_note' => $this->review_note,
            'admin_evidence_approvals' => $this->admin_evidence_approvals ?? [],
            'qa_submitted_at' => $this->qa_submitted_at?->toIso8601String(),
            'qa_deadline_at' => $this->qa_deadline_at?->toIso8601String(),
            'qa_bypassed_timeout' => (bool) $this->qa_bypassed_timeout,
            'is_qa_expired' => $this->isQaExpired(),

            // SLA Timers & PRD v1.2 Engine
            'sla_target_minutes' => (int) ($this->sla_target_minutes ?: \App\Models\SlaSetting::getMinutesForPriority($this->priority?->value ?? 'medium')),
            'sla_response_due_at' => $this->sla_response_due_at?->toIso8601String(),
            'sla_resolve_due_at' => $this->sla_resolve_due_at?->toIso8601String(),
            'sla_paused_at' => $this->sla_paused_at?->toIso8601String(),
            'sla_paused_seconds' => (int) $this->sla_paused_seconds,
            'is_sla_breached' => (bool) $this->is_sla_breached,
            'sla_progress' => app(\App\Services\ComplaintSlaService::class)->getProgress($this->resource),
            'pause_reason' => $this->pauseReason ? [
                'id' => $this->pauseReason->id,
                'code' => $this->pauseReason->code,
                'reason' => $this->pauseReason->reason,
            ] : null,
            'reopened_at' => $this->reopened_at?->toIso8601String(),
            'reopen_count' => (int) ($this->reopen_count ?? 0),
            'can_reopen' => $this->canBeReopened(),
            'first_response_at' => $this->first_response_at?->toIso8601String(),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),

            // Relations
            'created_by' => $this->whenLoaded('createdBy', fn () => [
                'id' => $this->createdBy->id,
                'name' => $this->createdBy->name,
            ]),
            'current_assignment' => $canViewInternalDispatch ? $this->whenLoaded('currentAssignment', function () {
                $a = $this->currentAssignment;
                if (! $a) {
                    return null;
                }
                $team = $this->assignedTeam?->name;
                $members = $this->assignedTeam ? $this->assignedTeam->activeUsers()->get(['users.id', 'users.name', 'users.phone'])->toArray() : [];

                return [
                    'id' => $a->id,
                    'assigned_team' => $team,
                    'team_members' => $members,
                    'technician_id' => $a->technician_id,
                    'technician_name' => $team ?: $a->technician?->name,
                    'technician_phone' => $a->technician?->phone,
                    'assigned_by_id' => $a->assigned_by_id,
                    'assigned_by_role' => $a->assigned_by_role,
                    'is_manual_assignment' => (bool) $a->is_manual_assignment,
                    'status' => $a->status,
                    'scheduled_visit_at' => $a->scheduled_visit_at?->toIso8601String(),
                    'notes' => $a->notes,
                    'assigned_at' => $a->assigned_at?->toIso8601String(),
                    'started_at' => $a->started_at?->toIso8601String(),
                    'resolved_at' => $a->resolved_at?->toIso8601String(),
                    'returned_at' => $a->returned_at?->toIso8601String(),
                    'return_reason' => $a->return_reason,
                ];
            }) : null,
            'all_assignments' => $canViewInternalDispatch ? $this->whenLoaded('assignments', fn () => $this->assignments->map(fn ($a) => [
                'id' => $a->id,
                'technician_id' => $a->technician_id,
                'technician_name' => $a->technician?->name,
                'technician_phone' => $a->technician?->phone,
                'assigned_by_role' => $a->assigned_by_role,
                'is_manual_assignment' => (bool) $a->is_manual_assignment,
                'status' => $a->status,
                'scheduled_visit_at' => $a->scheduled_visit_at?->toIso8601String(),
                'notes' => $a->notes,
                'assigned_at' => $a->assigned_at?->toIso8601String(),
                'started_at' => $a->started_at?->toIso8601String(),
                'resolved_at' => $a->resolved_at?->toIso8601String(),
                'returned_at' => $a->returned_at?->toIso8601String(),
                'return_reason' => $a->return_reason,
            ])
            ) : [],
            'evidence' => $this->whenLoaded('evidence', function () {
                if (! $this->evidence) {
                    return null;
                }

                $mediaItems = $this->relationLoaded('media') ? $this->media : $this->media()->get();
                $resolvedPhotos = collect($this->evidence->photos ?? [])
                    ->map(function ($p) use ($mediaItems) {
                        if (! is_string($p) || $p === '') {
                            return null;
                        }
                        if (str_starts_with($p, 'http://') || str_starts_with($p, 'https://') || str_starts_with($p, 'data:')) {
                            return $p;
                        }
                        if (\Illuminate\Support\Facades\Storage::disk('public')->exists($p)) {
                            return $p;
                        }

                        $matched = $mediaItems->firstWhere('path', $p);
                        if ($matched && \Illuminate\Support\Facades\Storage::disk($matched->disk)->exists($matched->path)) {
                            return $matched->url;
                        }

                        return null;
                    })
                    ->filter()
                    ->values()
                    ->all();

                if (empty($resolvedPhotos)) {
                    $resolvedPhotos = $mediaItems
                        ->whereIn('kind', ['before', 'after'])
                        ->filter(fn ($m) => \Illuminate\Support\Facades\Storage::disk($m->disk)->exists($m->path))
                        ->values()
                        ->map(fn ($m) => $m->url)
                        ->filter()
                        ->values()
                        ->all();
                }

                return [
                    'photos' => $resolvedPhotos,
                    'description' => $this->evidence->description,
                    'resolution_category' => $this->evidence->resolution_category?->value ?? $this->evidence->resolution_category,
                    'opm_redaman' => $this->evidence->opm_redaman,
                    'submitted_at' => $this->evidence->submitted_at?->toIso8601String(),
                ];
            }),
            'logs' => $this->whenLoaded('logs', fn () => $this->logs->map(fn ($l) => [
                'id' => $l->id,
                'from_status' => $l->from_status,
                'to_status' => $l->to_status,
                'action' => $l->action,
                'actor_name' => $l->actor?->name,
                'actor_role' => $l->actor_role,
                'notes' => $l->notes,
                'created_at' => $l->created_at?->toIso8601String(),
            ])
            ),
            'is_mass' => (bool) ($this->is_mass || $this->is_mass_outage),
            'incident_id' => $this->incident_id,
            'incident' => $this->whenLoaded('incident', fn () => $this->incident ? [
                'id' => $this->incident->id,
                'code' => $this->incident->code,
                'node_type' => $this->incident->node_type,
                'node_id' => $this->incident->node_id,
                'node_name' => $this->incident->node?->name ?? strtoupper($this->incident->node_type)." #{$this->incident->node_id}",
                'status' => $this->incident->status,
                'severity' => $this->incident->severity,
                'started_at' => $this->incident->started_at?->toIso8601String(),
                'detected_at' => $this->incident->detected_at?->toIso8601String(),
                'resolved_at' => $this->incident->resolved_at?->toIso8601String(),
                'summary' => $this->incident->summary,
            ] : null),
            'affected_customers' => $this->when($this->is_mass || $this->is_mass_outage, function () {
                if ($this->incident_id) {
                    return \App\Models\IncidentCustomer::with(['customer.odp:id,code,name', 'splitComplaint:id,ticket_number'])
                        ->where('incident_id', $this->incident_id)
                        ->get()
                        ->map(function ($ic) {
                            $c = $ic->customer;
                            $phoneClean = preg_replace('/\D+/', '', (string) ($c?->phone ?? ''));
                            if (str_starts_with($phoneClean, '0')) {
                                $phoneClean = '62'.substr($phoneClean, 1);
                            }
                            $waText = urlencode("Halo {$c?->name}, kami menginformasikan bahwa saat ini sedang terjadi gangguan jaringan di area Anda dan tim teknisi kami sedang dalam penanganan.");
                            $waUrl = $phoneClean ? "https://wa.me/{$phoneClean}?text={$waText}" : null;

                            return [
                                'id' => $c?->id,
                                'customer_code' => $c?->customer_code,
                                'name' => $c?->name,
                                'phone' => $c?->phone,
                                'address' => $c?->address,
                                'odp_id' => $c?->odp_id,
                                'odp_code' => $c?->odp?->code,
                                'odp_name' => $c?->odp?->name,
                                'odp_port' => $c?->odp_port,
                                'package' => $c?->package,
                                'status' => $c?->status,
                                'state' => $ic->state,
                                'first_seen_at' => $ic->first_seen_at?->toIso8601String(),
                                'restored_at' => $ic->restored_at?->toIso8601String(),
                                'split_complaint_id' => $ic->split_complaint_id,
                                'split_ticket_number' => $ic->splitComplaint?->ticket_number,
                                'whatsapp_url' => $waUrl,
                            ];
                        });
                }

                return $this->affectedCustomers->map(function ($c) {
                    return [
                        'id' => $c->id,
                        'customer_code' => $c->customer_code,
                        'name' => $c->name,
                        'phone' => $c->phone,
                        'address' => $c->address,
                        'odp_id' => $c->odp_id,
                        'odp_code' => $c->odp_code,
                        'odp_port' => $c->odp_port,
                        'package' => $c->package,
                        'status' => $c->status,
                        'state' => 'affected',
                    ];
                });
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
