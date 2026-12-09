import React from 'react';
import {
  Clock,
  UserCheck,
  Wrench,
  PauseCircle,
  CheckCircle2,
  CheckCheck,
  XCircle,
  RotateCcw,
  Users,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
} from 'lucide-react';
import type { ComplaintStatus, TicketLifecycleStage } from '../../types/complaint';
import { STATUS_LABELS } from '../../../../shared/i18n/id';

interface ComplaintStatusBadgeProps {
  status: ComplaintStatus | string;
  lifecycleStage?: TicketLifecycleStage | string;
  lifecycleLabel?: string;
  reviewStatus?: string;
  isQaExpired?: boolean;
  isAdminFinalized?: boolean;
  isRework?: boolean;
  className?: string;
  showIcon?: boolean;
}

export const COMPLAINT_STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; border: string; icon: React.ComponentType<{ className?: string }> }
> = {
  open: {
    label: STATUS_LABELS.ticket.open,
    bg: 'bg-blue-50 dark:bg-blue-950/50',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800',
    icon: Clock,
  },
  unassigned: {
    label: STATUS_LABELS.ticket.unassigned,
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
    icon: Clock,
  },
  escalated_to_admin: {
    label: STATUS_LABELS.ticket.escalated_to_admin,
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800',
    icon: AlertTriangle,
  },
  assigned: {
    label: STATUS_LABELS.ticket.assigned,
    bg: 'bg-indigo-50 dark:bg-indigo-950/50',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800',
    icon: UserCheck,
  },
  in_progress: {
    label: STATUS_LABELS.ticket.in_progress,
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
    icon: Wrench,
  },
  pending_customer: {
    label: STATUS_LABELS.ticket.pending_customer,
    bg: 'bg-orange-50 dark:bg-orange-950/50',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-200 dark:border-orange-800',
    icon: PauseCircle,
  },
  phase_1_completed: {
    label: 'Tahap 1 Selesai (Menunggu Absen)',
    bg: 'bg-teal-50 dark:bg-teal-950/50',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-800',
    icon: Users,
  },
  resolved: {
    label: STATUS_LABELS.ticket.resolved,
    bg: 'bg-blue-50 dark:bg-blue-950/50',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800',
    icon: ShieldCheck,
  },
  closed: {
    label: STATUS_LABELS.ticket.closed,
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800',
    icon: CheckCheck,
  },
  cancelled: {
    label: STATUS_LABELS.ticket.cancelled,
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800',
    icon: XCircle,
  },
  reopened: {
    label: STATUS_LABELS.ticket.reopened,
    bg: 'bg-indigo-50 dark:bg-indigo-950/50',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800',
    icon: RotateCcw,
  },
};

export const ComplaintStatusBadge: React.FC<ComplaintStatusBadgeProps> = ({
  status,
  lifecycleStage,
  lifecycleLabel,
  reviewStatus,
  isQaExpired = false,
  isAdminFinalized,
  isRework = false,
  className = '',
  showIcon = true,
}) => {
  // Prioritaskan tampilan siklus hidup terpadu agar tidak ambigu pasca-pengerjaan teknisi
  if (isRework || (lifecycleStage === 'in_progress' && reviewStatus === 'rework')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 ${className}`}>
        {showIcon && <RotateCcw className="w-3.5 h-3.5 shrink-0" />}
        <span>{lifecycleLabel || STATUS_LABELS.review.rework}</span>
      </span>
    );
  }

  if (lifecycleStage === 'qa_review') {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800 ${className}`}>
        {showIcon && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
        <span>{lifecycleLabel || STATUS_LABELS.review.pending_qa}</span>
      </span>
    );
  }

  if (lifecycleStage === 'admin_approval') {
    const isFlagged = reviewStatus === 'flagged';
    const isBypass = isQaExpired || reviewStatus === 'expired_to_admin';
    const styleCls = isFlagged
      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
      : isBypass
      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
      : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800';
    const StageIcon = isFlagged ? AlertOctagon : isBypass ? AlertTriangle : ShieldCheck;

    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${styleCls} ${className}`}>
        {showIcon && <StageIcon className="w-3.5 h-3.5 shrink-0" />}
        <span>{lifecycleLabel || STATUS_LABELS.ticket.resolved}</span>
      </span>
    );
  }

  if (lifecycleStage === 'completed' || isAdminFinalized) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 ${className}`}>
        {showIcon && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
        <span>{lifecycleLabel || STATUS_LABELS.ticket.closed}</span>
      </span>
    );
  }

  const config = COMPLAINT_STATUS_CONFIG[String(status)] || COMPLAINT_STATUS_CONFIG.open;
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${config.bg} ${config.text} ${config.border} ${className}`}
    >
      {showIcon && <Icon className="w-3.5 h-3.5 flex-shrink-0" />}
      <span>{lifecycleLabel || config.label}</span>
    </span>
  );
};
