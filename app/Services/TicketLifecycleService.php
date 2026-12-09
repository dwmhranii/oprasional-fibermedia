<?php

namespace App\Services;

use App\Models\Complaint;
use App\Models\DispatchSetting;
use App\Models\Task;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class TicketLifecycleService
{
    public const STAGE_UNASSIGNED = 'unassigned';
    public const STAGE_IN_PROGRESS = 'in_progress';
    public const STAGE_PENDING_CUSTOMER = 'pending_customer';
    public const STAGE_QA_REVIEW = 'qa_review';
    public const STAGE_ADMIN_APPROVAL = 'admin_approval';
    public const STAGE_COMPLETED = 'completed';
    public const STAGE_CANCELLED = 'cancelled';

    public const ALL_STAGES = [
        self::STAGE_UNASSIGNED,
        self::STAGE_IN_PROGRESS,
        self::STAGE_PENDING_CUSTOMER,
        self::STAGE_QA_REVIEW,
        self::STAGE_ADMIN_APPROVAL,
        self::STAGE_COMPLETED,
        self::STAGE_CANCELLED,
    ];

    public function isQaCheckingEnabled(): bool
    {
        try {
            return (bool) (DispatchSetting::getEffective()['qa_checking_enabled'] ?? true);
        } catch (\Throwable) {
            return true;
        }
    }

    public function getQaTimeoutMinutes(): int
    {
        try {
            return (int) (DispatchSetting::getEffective()['qa_timeout_menit'] ?? 15);
        } catch (\Throwable) {
            return 15;
        }
    }

    public function isTicketCancelled(Model $ticket): bool
    {
        $status = strtolower((string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status));

        return in_array($status, ['cancelled', 'rejected', 'failed'], true);
    }

    public function isAdminFinalized(Model $ticket): bool
    {
        $status = strtolower((string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status));
        $reviewStatus = strtolower((string) ($ticket->review_status ?? 'none'));

        if ($this->isTicketCancelled($ticket)) {
            return false;
        }

        if ($ticket instanceof Task) {
            if (! empty($ticket->completed_at)) {
                return true;
            }

            return in_array($status, ['completed', 'closed'], true)
                && ! in_array($reviewStatus, ['needs_review', 'pending_qa', 'flagged', 'rework'], true);
        }

        if ($status === 'closed' || ! empty($ticket->closed_at) || ! empty($ticket->verified_at)) {
            return true;
        }

        // Keluhan massal atau resolusi remote/legacy langsung tanpa alur kerja lapangan
        if ($status === 'resolved') {
            $hasFieldEvidence = $ticket->relationLoaded('evidence')
                ? (bool) $ticket->getRelation('evidence')
                : $ticket->evidence()->exists();

            return empty($ticket->phase_1_completed_at)
                && empty($ticket->qa_submitted_at)
                && ! $hasFieldEvidence
                && ! in_array($reviewStatus, ['pending_qa', 'needs_review', 'rework', 'flagged', 'approved', 'expired_to_admin'], true);
        }

        return false;
    }

    public function isPhase2Completed(Model $ticket): bool
    {
        if (! empty($ticket->phase_2_completed_at)) {
            return true;
        }

        if ($ticket->relationLoaded('phase2Requirements')) {
            $reqs = $ticket->getRelation('phase2Requirements');
            if ($reqs->isNotEmpty()) {
                return $reqs->every(fn ($r) => $r->completed_at !== null || $r->waived_by_id !== null);
            }
        } elseif (method_exists($ticket, 'phase2Requirements') && $ticket->phase2Requirements()->exists()) {
            return $ticket->phase2Requirements()
                ->whereNull('completed_at')
                ->whereNull('waived_by_id')
                ->doesntExist();
        }

        $hasTicketAttendance = $ticket->relationLoaded('ticketAttendances')
            ? $ticket->getRelation('ticketAttendances')->isNotEmpty()
            : (method_exists($ticket, 'ticketAttendances') && $ticket->ticketAttendances()->exists());

        if ($hasTicketAttendance) {
            return true;
        }

        if ($ticket instanceof Complaint) {
            $hasLegacyAttendance = $ticket->relationLoaded('attendances')
                ? $ticket->getRelation('attendances')->isNotEmpty()
                : $ticket->attendances()->exists();

            if ($hasLegacyAttendance && $ticket->allTeamMembersAttended()) {
                return true;
            }
        }

        return false;
    }

    public function isQaExpired(Model $ticket): bool
    {
        if (! empty($ticket->qa_bypassed_timeout)) {
            return true;
        }

        $reviewStatus = strtolower((string) ($ticket->review_status ?? 'none'));
        if ($reviewStatus === 'expired_to_admin') {
            return true;
        }

        if ($reviewStatus === 'approved' || $reviewStatus === 'flagged' || $reviewStatus === 'rework') {
            return false;
        }

        return ! empty($ticket->qa_deadline_at) && now()->greaterThan($ticket->qa_deadline_at);
    }

    /**
     * Klasifikasi lengkap siklus hidup satu tiket (Complaint atau Task).
     *
     * @return array<string, mixed>
     */
    public function classify(Model $ticket, ?bool $qaEnabled = null): array
    {
        $qaEnabled = $qaEnabled ?? $this->isQaCheckingEnabled();
        $status = strtolower((string) ($ticket->status instanceof \BackedEnum ? $ticket->status->value : $ticket->status));
        $reviewStatus = strtolower((string) ($ticket->review_status ?? 'none'));

        if ($this->isTicketCancelled($ticket)) {
            $label = $status === 'failed' ? 'Gagal' : 'Dibatalkan';

            return [
                'lifecycle_stage' => self::STAGE_CANCELLED,
                'lifecycle_label' => $label,
                'review_tier' => 'none',
                'is_admin_finalized' => false,
                'is_cancelled' => true,
                'is_rework' => false,
                'is_flagged' => false,
                'is_qa_waiting' => false,
                'is_qa_expired' => false,
                'is_sla_paused' => false,
                'sla_pause_reason_type' => null,
            ];
        }

        if ($this->isAdminFinalized($ticket)) {
            $label = $status === 'closed' ? 'Selesai (Ditutup)' : 'Selesai';

            return [
                'lifecycle_stage' => self::STAGE_COMPLETED,
                'lifecycle_label' => $label,
                'review_tier' => 'none',
                'is_admin_finalized' => true,
                'is_cancelled' => false,
                'is_rework' => false,
                'is_flagged' => false,
                'is_qa_waiting' => false,
                'is_qa_expired' => (bool) $ticket->qa_bypassed_timeout || $reviewStatus === 'expired_to_admin',
                'is_sla_paused' => false,
                'sla_pause_reason_type' => null,
            ];
        }

        if ($ticket instanceof Complaint && $status === 'pending_customer') {
            return [
                'lifecycle_stage' => self::STAGE_PENDING_CUSTOMER,
                'lifecycle_label' => 'Pending / Dijeda',
                'review_tier' => 'none',
                'is_admin_finalized' => false,
                'is_cancelled' => false,
                'is_rework' => false,
                'is_flagged' => false,
                'is_qa_waiting' => false,
                'is_qa_expired' => false,
                'is_sla_paused' => true,
                'sla_pause_reason_type' => 'customer',
            ];
        }

        $hasTeam = $ticket instanceof Task
            ? (! empty($ticket->assigned_team_id) || ! empty($ticket->assigned_team))
            : ! empty($ticket->assigned_team_id);

        $unassignedStatuses = $ticket instanceof Task
            ? ['pending', 'unassigned', 'escalated_to_admin']
            : ['open', 'unassigned', 'escalated_to_admin'];

        if (in_array($status, $unassignedStatuses, true) || ! $hasTeam) {
            $label = match ($status) {
                'open' => 'Pengaduan Baru',
                'escalated_to_admin' => 'Eskalasi ke Admin',
                'reopened' => 'Dibuka Kembali (Belum Ditugaskan)',
                'pending' => 'Menunggu Penugasan',
                default => 'Belum Ditugaskan',
            };

            return [
                'lifecycle_stage' => self::STAGE_UNASSIGNED,
                'lifecycle_label' => $label,
                'review_tier' => 'none',
                'is_admin_finalized' => false,
                'is_cancelled' => false,
                'is_rework' => false,
                'is_flagged' => false,
                'is_qa_waiting' => false,
                'is_qa_expired' => false,
                'is_sla_paused' => false,
                'sla_pause_reason_type' => null,
            ];
        }

        $isSubmittedStatus = $ticket instanceof Task
            ? in_array($status, ['phase_1_submitted', 'completed', 'closed'], true)
            : in_array($status, ['phase_1_completed', 'resolved'], true);

        $isPhase2Done = $this->isPhase2Completed($ticket);
        $isLegacyReviewTask = $ticket instanceof Task
            && $status === 'completed'
            && in_array($reviewStatus, ['needs_review', 'pending_qa', 'approved', 'flagged', 'expired_to_admin'], true);

        $isReadyForReviewQueue = $isSubmittedStatus
            && $reviewStatus !== 'rework'
            && ($isPhase2Done || $isLegacyReviewTask || $reviewStatus === 'approved' || $reviewStatus === 'flagged');

        if (! $isReadyForReviewQueue) {
            $isRework = $reviewStatus === 'rework';
            $label = match (true) {
                $isRework => 'Perbaikan Ulang (Rework)',
                $status === 'phase_1_completed' || $status === 'phase_1_submitted' => 'Tahap 1 Selesai (Menunggu Absen Tim)',
                $status === 'on_the_way' => 'Dalam Perjalanan',
                $status === 'arrived' => 'Tiba di Lokasi',
                $status === 'assigned' => 'Dikerjakan Tim',
                default => 'Sedang Dikerjakan',
            };

            $manualPaused = $ticket instanceof Complaint && ! empty($ticket->sla_paused_at);

            return [
                'lifecycle_stage' => self::STAGE_IN_PROGRESS,
                'lifecycle_label' => $label,
                'review_tier' => 'none',
                'is_admin_finalized' => false,
                'is_cancelled' => false,
                'is_rework' => $isRework,
                'is_flagged' => false,
                'is_qa_waiting' => false,
                'is_qa_expired' => false,
                'is_sla_paused' => $manualPaused,
                'sla_pause_reason_type' => $manualPaused ? 'customer' : null,
            ];
        }

        $isQaExpired = $this->isQaExpired($ticket);

        if ($qaEnabled && ! $isQaExpired && ! in_array($reviewStatus, ['approved', 'flagged', 'expired_to_admin'], true)) {
            return [
                'lifecycle_stage' => self::STAGE_QA_REVIEW,
                'lifecycle_label' => 'Tinjauan 1: Menunggu Validasi QA/PIC',
                'review_tier' => 'qa_tier_1',
                'is_admin_finalized' => false,
                'is_cancelled' => false,
                'is_rework' => false,
                'is_flagged' => false,
                'is_qa_waiting' => true,
                'is_qa_expired' => false,
                'is_sla_paused' => true,
                'sla_pause_reason_type' => 'validation',
            ];
        }

        if ($reviewStatus === 'flagged') {
            $label = 'Bermasalah — Tinjauan Admin';
            $tier = 'admin_flagged';
        } elseif ($isQaExpired || $reviewStatus === 'expired_to_admin') {
            $label = 'Tinjauan Langsung Admin (QA Terlewat >15 mnt)';
            $tier = 'admin_direct_bypass';
        } elseif ($reviewStatus === 'approved' && $qaEnabled) {
            $label = 'Tinjauan 2: Approval Admin (Lolos QA)';
            $tier = 'admin_tier_2';
        } else {
            $label = 'Menunggu Approval Admin';
            $tier = 'admin_direct_bypass';
        }

        return [
            'lifecycle_stage' => self::STAGE_ADMIN_APPROVAL,
            'lifecycle_label' => $label,
            'review_tier' => $tier,
            'is_admin_finalized' => false,
            'is_cancelled' => false,
            'is_rework' => false,
            'is_flagged' => $reviewStatus === 'flagged',
            'is_qa_waiting' => false,
            'is_qa_expired' => $isQaExpired,
            'is_sla_paused' => true,
            'sla_pause_reason_type' => 'validation',
        ];
    }

    /**
     * Terapkan filter SQL tahap siklus hidup pada query Complaint (konsisten dengan classify()).
     */
    public function applyComplaintStageFilter(Builder $query, string $stage, ?bool $qaEnabled = null): Builder
    {
        if ($stage === 'all' || $stage === '') {
            return $query;
        }

        $qaEnabled = $qaEnabled ?? $this->isQaCheckingEnabled();
        $now = now();

        $isCancelled = fn (Builder $q) => $q->whereIn('status', ['cancelled', 'rejected']);

        $isFinalized = function (Builder $q) {
            $q->whereNotIn('status', ['cancelled', 'rejected'])
                ->where(function (Builder $fin) {
                    $fin->where('status', 'closed')
                        ->orWhereNotNull('closed_at')
                        ->orWhereNotNull('verified_at')
                        ->orWhere(function (Builder $autoResolved) {
                            $autoResolved->where('status', 'resolved')
                                ->whereNull('phase_1_completed_at')
                                ->whereNull('qa_submitted_at')
                                ->whereDoesntHave('evidence')
                                ->where(function (Builder $rev) {
                                    $rev->whereNull('review_status')
                                        ->orWhereNotIn('review_status', ['pending_qa', 'needs_review', 'rework', 'flagged', 'approved', 'expired_to_admin']);
                                });
                        });
                });
        };

        $isPhase2Done = function (Builder $q) {
            $q->whereNotNull('phase_2_completed_at')
                ->orWhere(function (Builder $sub) {
                    $sub->whereHas('phase2Requirements')
                        ->whereDoesntHave('phase2Requirements', fn ($r) => $r->whereNull('completed_at')->whereNull('waived_by_id'));
                })
                ->orWhere(function (Builder $sub) {
                    $sub->whereDoesntHave('phase2Requirements')
                        ->where(fn ($a) => $a->whereHas('ticketAttendances')->orWhereHas('attendances'));
                });
        };

        $isReadyForReview = function (Builder $q) use ($isFinalized, $isPhase2Done) {
            $q->whereNotIn('status', ['cancelled', 'rejected'])
                ->whereNot($isFinalized)
                ->whereNotNull('assigned_team_id')
                ->whereIn('status', ['phase_1_completed', 'resolved'])
                ->where(fn ($r) => $r->whereNull('review_status')->orWhere('review_status', '!=', 'rework'))
                ->where(function (Builder $ready) use ($isPhase2Done) {
                    $ready->whereIn('review_status', ['approved', 'flagged'])
                        ->orWhere($isPhase2Done);
                });
        };

        $isQaExpiredSql = function (Builder $q) use ($now) {
            $q->where(function (Builder $exp) use ($now) {
                $exp->where('qa_bypassed_timeout', true)
                    ->orWhere('review_status', 'expired_to_admin')
                    ->orWhere(function (Builder $deadline) use ($now) {
                        $deadline->whereNotNull('qa_deadline_at')
                            ->where('qa_deadline_at', '<=', $now)
                            ->where(fn ($r) => $r->whereNull('review_status')->orWhereNotIn('review_status', ['approved', 'flagged', 'rework']));
                    });
            });
        };

        return match ($stage) {
            self::STAGE_CANCELLED => $query->where($isCancelled),
            self::STAGE_COMPLETED => $query->where($isFinalized),
            self::STAGE_PENDING_CUSTOMER => $query->whereNotIn('status', ['cancelled', 'rejected'])
                ->whereNot($isFinalized)
                ->where('status', 'pending_customer'),
            self::STAGE_UNASSIGNED => $query->whereNotIn('status', ['cancelled', 'rejected', 'pending_customer'])
                ->whereNot($isFinalized)
                ->where(function (Builder $u) {
                    $u->whereIn('status', ['open', 'unassigned', 'escalated_to_admin'])
                        ->orWhereNull('assigned_team_id');
                }),
            self::STAGE_QA_REVIEW => $qaEnabled
                ? $query->where($isReadyForReview)
                    ->where(fn ($r) => $r->whereNull('review_status')->orWhereNotIn('review_status', ['approved', 'flagged', 'expired_to_admin']))
                    ->whereNot($isQaExpiredSql)
                : $query->whereRaw('1 = 0'),
            self::STAGE_ADMIN_APPROVAL => $qaEnabled
                ? $query->where($isReadyForReview)
                    ->where(function (Builder $adm) use ($isQaExpiredSql) {
                        $adm->whereIn('review_status', ['approved', 'flagged', 'expired_to_admin'])
                            ->orWhere($isQaExpiredSql);
                    })
                : $query->where($isReadyForReview),
            self::STAGE_IN_PROGRESS => $query->whereNotIn('status', ['cancelled', 'rejected', 'pending_customer', 'open', 'unassigned', 'escalated_to_admin'])
                ->whereNotNull('assigned_team_id')
                ->whereNot($isFinalized)
                ->whereNot($isReadyForReview),
            default => $query,
        };
    }

    /**
     * Terapkan filter SQL tahap siklus hidup pada query Task PSB (konsisten dengan classify()).
     */
    public function applyTaskStageFilter(Builder $query, string $stage, ?bool $qaEnabled = null): Builder
    {
        if ($stage === 'all' || $stage === '') {
            return $query;
        }

        $qaEnabled = $qaEnabled ?? $this->isQaCheckingEnabled();
        $now = now();

        $isCancelled = fn (Builder $q) => $q->whereIn('status', ['cancelled', 'failed']);

        $isCompleted = function (Builder $q) {
            $q->whereNotIn('status', ['cancelled', 'failed'])
                ->where(function (Builder $comp) {
                    $comp->whereNotNull('completed_at')
                        ->orWhere(function (Builder $st) {
                            $st->whereIn('status', ['completed', 'closed'])
                                ->where(fn ($r) => $r->whereNull('review_status')->orWhereNotIn('review_status', ['needs_review', 'pending_qa', 'flagged', 'rework']));
                        });
                });
        };

        $isPhase2Done = function (Builder $q) {
            $q->whereNotNull('phase_2_completed_at')
                ->orWhere(function (Builder $sub) {
                    $sub->whereHas('phase2Requirements')
                        ->whereDoesntHave('phase2Requirements', fn ($r) => $r->whereNull('completed_at')->whereNull('waived_by_id'));
                })
                ->orWhere(function (Builder $sub) {
                    $sub->whereDoesntHave('phase2Requirements')
                        ->whereHas('ticketAttendances');
                });
        };

        $hasTeam = function (Builder $q) {
            $q->where(fn ($t) => $t->whereNotNull('assigned_team_id')->orWhere(fn ($n) => $n->whereNotNull('assigned_team')->where('assigned_team', '!=', '')));
        };

        $isReadyForReview = function (Builder $q) use ($isCompleted, $hasTeam, $isPhase2Done) {
            $q->whereNotIn('status', ['cancelled', 'failed', 'pending', 'unassigned', 'escalated_to_admin'])
                ->whereNot($isCompleted)
                ->where($hasTeam)
                ->whereIn('status', ['phase_1_submitted', 'completed', 'closed'])
                ->where(fn ($r) => $r->whereNull('review_status')->orWhere('review_status', '!=', 'rework'))
                ->where(function (Builder $ready) use ($isPhase2Done) {
                    $ready->whereIn('review_status', ['approved', 'flagged', 'needs_review'])
                        ->orWhere($isPhase2Done);
                });
        };

        $isQaExpiredSql = function (Builder $q) use ($now) {
            $q->where(function (Builder $exp) use ($now) {
                $exp->where('qa_bypassed_timeout', true)
                    ->orWhere('review_status', 'expired_to_admin')
                    ->orWhere(function (Builder $deadline) use ($now) {
                        $deadline->whereNotNull('qa_deadline_at')
                            ->where('qa_deadline_at', '<=', $now)
                            ->where(fn ($r) => $r->whereNull('review_status')->orWhereNotIn('review_status', ['approved', 'flagged', 'rework']));
                    });
            });
        };

        return match ($stage) {
            self::STAGE_CANCELLED => $query->where($isCancelled),
            self::STAGE_COMPLETED => $query->where($isCompleted),
            self::STAGE_PENDING_CUSTOMER => $query->whereRaw('1 = 0'),
            self::STAGE_UNASSIGNED => $query->whereNotIn('status', ['cancelled', 'failed'])
                ->whereNot($isCompleted)
                ->where(function (Builder $u) {
                    $u->whereIn('status', ['pending', 'unassigned', 'escalated_to_admin'])
                        ->orWhere(fn ($noTeam) => $noTeam->whereNull('assigned_team_id')->where(fn ($s) => $s->whereNull('assigned_team')->orWhere('assigned_team', '')));
                }),
            self::STAGE_QA_REVIEW => $qaEnabled
                ? $query->where($isReadyForReview)
                    ->where(fn ($r) => $r->whereNull('review_status')->orWhereNotIn('review_status', ['approved', 'flagged', 'expired_to_admin']))
                    ->whereNot($isQaExpiredSql)
                : $query->whereRaw('1 = 0'),
            self::STAGE_ADMIN_APPROVAL => $qaEnabled
                ? $query->where($isReadyForReview)
                    ->where(function (Builder $adm) use ($isQaExpiredSql) {
                        $adm->whereIn('review_status', ['approved', 'flagged', 'expired_to_admin'])
                            ->orWhere($isQaExpiredSql);
                    })
                : $query->where($isReadyForReview),
            self::STAGE_IN_PROGRESS => $query->whereNotIn('status', ['cancelled', 'failed', 'pending', 'unassigned', 'escalated_to_admin'])
                ->whereNot($isCompleted)
                ->where($hasTeam)
                ->whereNot($isReadyForReview),
            default => $query,
        };
    }
}
