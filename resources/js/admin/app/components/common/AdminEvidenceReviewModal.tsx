import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle, ShieldCheck, X } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ACTIONS } from '../../../../shared/i18n/id';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import { AdminEvidenceReviewCard, buildAdminEvidenceItems } from './AdminEvidenceReviewCard';

interface AdminEvidenceReviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketType: 'psb' | 'complaint';
  ticketId: number;
  onAfterSolve?: () => void;
}

/**
 * Modal ringkas khusus untuk Tinjauan & Approval tiap bukti Admin
 * tanpa menduplikasi tab Ringkasan, Penugasan, atau Riwayat halaman detail.
 */
export const AdminEvidenceReviewModal: React.FC<AdminEvidenceReviewModalProps> = ({
  open,
  onOpenChange,
  ticketType,
  ticketId,
  onAfterSolve,
}) => {
  const { isSuperadmin } = useAuth();
  const queryClient = useQueryClient();
  const [previewImage, setPreviewImage] = useState<{ open: boolean; url: string; title: string }>({
    open: false,
    url: '',
    title: '',
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['ticketUnifiedDetail', ticketType, ticketId],
    queryFn: async () => {
      const res = await apiClient.get<any>(`/dispatch/tickets/${ticketType}/${ticketId}/unified-detail`);
      return res?.data?.ticket ? res.data : res?.ticket ? res : res?.data || res;
    },
    enabled: open && !!ticketId,
  });

  const ticket = data?.ticket;
  const phase1 = data?.phase1;
  const attendances = data?.evidence?.attendances || [];
  const adminEvidenceApprovals = ticket?.admin_evidence_approvals || {};

  const evidenceItems = buildAdminEvidenceItems(phase1, attendances);
  const allEvidenceApproved =
    evidenceItems.length === 0 ||
    evidenceItems.every((i) => adminEvidenceApprovals[i.key]?.status === 'approved');

  const isTicketFinalizedByAdmin = Boolean(
    ticket?.is_admin_finalized ??
      (ticket?.status === 'completed' ||
        ticket?.status === 'closed' ||
        ticket?.status === 'cancelled' ||
        (ticket?.status === 'resolved' &&
          Boolean(ticket?.verified_at || ticket?.closed_at || ticket?.qa_bypassed_timeout)))
  );

  const isPhase1Submitted = Boolean(
    ticket?.phase_1_submitted_at ||
      ticket?.phase_1_completed_at ||
      ticket?.status === 'phase_1_submitted' ||
      ticket?.status === 'phase_1_completed' ||
      phase1?.photo_before_url ||
      phase1?.photo_after_url ||
      phase1?.signature_url ||
      ['pending_qa', 'needs_review', 'rework', 'flagged', 'approved', 'expired_to_admin'].includes(
        ticket?.review_status
      )
  );

  const isQaExpired = Boolean(
    ticket?.is_qa_expired ||
      ticket?.qa_bypassed_timeout ||
      (ticket?.qa_deadline_at &&
        new Date(ticket.qa_deadline_at).getTime() <= Date.now() &&
        ticket?.review_status !== 'approved')
  );

  const canAdminSolve =
    isPhase1Submitted &&
    (ticket?.review_status === 'approved' || isSuperadmin || isQaExpired) &&
    allEvidenceApproved;

  const solveTicketMutation = useMutation({
    mutationFn: async () => apiClient.post(`/work-orders/${ticketType}/${ticketId}/solve`),
    onSuccess: (res: any) => {
      toast.success(res?.message || 'Tiket resmi diselesaikan oleh Admin.');
      refetch();
      queryClient.invalidateQueries({ queryKey: ['admin', 'work-orders'] });
      queryClient.invalidateQueries({ queryKey: ['adminComplaints'] });
      onAfterSolve?.();
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || err?.message || 'Gagal menyelesaikan tiket.');
    },
  });

  const ticketNumber = ticket?.ticket_number || ticket?.task_number || `#${ticketId}`;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          hideCloseButton
          className="w-[95vw] max-w-[95vw] sm:max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl"
        >
          <div className="shrink-0 px-5 py-4 border-b border-border bg-card flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-sm sm:text-base font-bold text-foreground truncate">
                  Tinjauan Bukti &amp; Approval Admin — <span className="font-mono">{ticketNumber}</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground truncate">
                  Setujui tiap bukti pengerjaan dan absensi lokasi sebelum menyelesaikan tiket.
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors shrink-0"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {isLoading ? (
              <div className="py-16 flex flex-col items-center justify-center text-center">
                <div className="w-7 h-7 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs text-muted-foreground">Memuat daftar bukti lapangan...</p>
              </div>
            ) : (
              <AdminEvidenceReviewCard
                ticketType={ticketType}
                ticketId={ticketId}
                adminEvidenceApprovals={adminEvidenceApprovals}
                phase1={phase1}
                attendances={attendances}
                isTicketFinalizedByAdmin={isTicketFinalizedByAdmin}
                onPreviewImage={setPreviewImage}
                onAfterChange={() => {
                  refetch();
                  onAfterSolve?.();
                }}
              />
            )}
          </div>

          <div className="shrink-0 px-5 py-3.5 border-t border-border bg-card flex items-center justify-between gap-3 flex-wrap">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs h-9">
              {ACTIONS.close}
            </Button>

            {!isTicketFinalizedByAdmin && (
              <Button
                type="button"
                size="sm"
                disabled={solveTicketMutation.isPending || !canAdminSolve}
                onClick={() => solveTicketMutation.mutate()}
                className={`${
                  isQaExpired && ticket?.review_status !== 'approved'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                } text-xs h-9 font-semibold disabled:opacity-50`}
              >
                <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                {solveTicketMutation.isPending
                  ? 'Memproses Approval...'
                  : isQaExpired && ticket?.review_status !== 'approved'
                  ? ACTIONS.solveWithoutQa
                  : ACTIONS.solveTicket}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ImagePreviewModal
        isOpen={previewImage.open}
        onClose={() => setPreviewImage({ open: false, url: '', title: '' })}
        imageUrl={previewImage.url}
        title={previewImage.title}
      />
    </>
  );
};
