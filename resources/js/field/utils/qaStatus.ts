import { WorkOrder } from '../types';

export type WorkOrderFilterKey =
  | 'needs_review'
  | 'expired'
  | 'submitted'
  | 'active'
  | 'assigned'
  | 'psb'
  | 'complaint'
  | 'done'
  | 'all';

/**
 * Cek apakah tiket sudah selesai ditutup atau disetujui Admin secara resmi.
 */
export const isQaClosedOrApproved = (wo: WorkOrder): boolean =>
  Boolean(wo.is_admin_finalized) ||
  wo.lifecycle_stage === 'completed' ||
  wo.status === 'closed' ||
  wo.bast_status === 'approved_by_admin';

/**
 * Cek apakah tiket dalam antrean perbaikan ulang (Rework).
 */
export const isReworkTicket = (wo: WorkOrder): boolean =>
  !isQaClosedOrApproved(wo) &&
  (Boolean(wo.is_rework) || wo.review_status === 'rework');

/**
 * Cek apakah pekerjaan tiket sudah selesai divalidasi QA/PIC atau diselesaikan Admin.
 */
export const isQaValidatedDone = (wo: WorkOrder): boolean =>
  isQaClosedOrApproved(wo) || wo.review_status === 'approved';

/**
 * Cek apakah hasil peninjauan QA sudah terkirim ke Admin (Lolos QA / Bermasalah / Selesai Resmi).
 */
export const isQaSubmitted = (wo: WorkOrder): boolean =>
  isQaClosedOrApproved(wo) ||
  wo.review_status === 'approved' ||
  wo.review_status === 'flagged';

/**
 * Cek apakah batas waktu 15 menit QA telah terlewat dan tiket dialihkan langsung ke Tinjauan Admin.
 */
export const isQaExpiredTicket = (wo: WorkOrder): boolean => {
  if (isQaClosedOrApproved(wo) || isReworkTicket(wo)) return false;
  if (wo.review_status === 'approved' || wo.review_status === 'flagged') return false;

  if (wo.lifecycle_stage === 'admin_approval') return true;
  if (wo.lifecycle_stage === 'qa_review' || wo.lifecycle_stage === 'in_progress') return false;

  return (
    wo.review_status === 'expired_to_admin' ||
    Boolean(wo.qa_bypassed_timeout) ||
    Boolean(wo.is_qa_expired) ||
    Boolean(wo.qa_deadline_at && Date.now() > new Date(wo.qa_deadline_at).getTime())
  );
};

/**
 * Cek apakah tiket aktif menunggu Tinjauan 1 QA/PIC dalam batas 15 menit.
 */
export const isNeedsQaReview = (wo: WorkOrder): boolean => {
  if (isQaSubmitted(wo) || isReworkTicket(wo) || isQaExpiredTicket(wo)) {
    return false;
  }

  if (wo.lifecycle_stage) {
    return wo.lifecycle_stage === 'qa_review';
  }

  const isPhase2Done = Boolean(
    wo.phase_2_done ||
    (wo.phase2_requirements &&
      wo.phase2_requirements.length > 0 &&
      wo.phase2_requirements.every((r) => Boolean(r.completed_at || r.waived)))
  );

  return (
    wo.review_status === 'pending_qa' ||
    wo.review_status === 'needs_review' ||
    ((wo.status === 'resolved' ||
      wo.status === 'phase1_completed' ||
      (wo as any).status === 'phase_1_completed' ||
      (wo as any).status === 'phase_1_submitted') &&
      isPhase2Done)
  );
};
