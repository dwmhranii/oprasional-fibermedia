import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '../../lib/api';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  FileWarning,
  Info,
  Maximize2,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { ACTIONS, ADMIN_EVIDENCE_REVIEW_LABELS } from '../../../../shared/i18n/id';

export interface AdminEvidenceItem {
  key: string;
  title: string;
  category: string;
  imageUrl?: string | null;
  isSignature?: boolean;
  metaLines: string[];
  anomalies: string[];
  geofenceStatus?: string;
}

export type AdminEvidenceApprovalsMap = Record<
  string,
  {
    status?: 'approved' | 'rejected';
    reviewed_by_id?: number;
    reviewed_by_name?: string;
    reviewed_at?: string;
    note?: string | null;
  }
>;

/**
 * Susun daftar item bukti kerja & absensi yang benar-benar dikirim oleh tim lapangan.
 */
export function buildAdminEvidenceItems(phase1: any, attendances: any[]): AdminEvidenceItem[] {
  const items: AdminEvidenceItem[] = [];

  if (phase1?.photo_before_url) {
    const meta: string[] = [];
    if (phase1.photo_before_captured_at) {
      meta.push(`Diambil: ${new Date(phase1.photo_before_captured_at).toLocaleString('id-ID')} WIB`);
    }
    if (phase1.photo_before_uploader) {
      meta.push(`Pengunggah: ${phase1.photo_before_uploader}`);
    }
    items.push({
      key: 'phase1_before',
      title: 'Foto Sebelum Pengerjaan',
      category: 'Tahap 1: Pengerjaan',
      imageUrl: phase1.photo_before_url,
      metaLines: meta,
      anomalies: phase1.photo_before_is_anomaly ? phase1.photo_before_anomaly_reasons || [] : [],
    });
  }

  if (phase1?.photo_after_url) {
    const meta: string[] = [];
    if (phase1.photo_after_captured_at) {
      meta.push(`Diambil: ${new Date(phase1.photo_after_captured_at).toLocaleString('id-ID')} WIB`);
    }
    if (phase1.photo_after_uploader) {
      meta.push(`Pengunggah: ${phase1.photo_after_uploader}`);
    }
    items.push({
      key: 'phase1_after',
      title: 'Foto Sesudah Pengerjaan',
      category: 'Tahap 1: Pengerjaan',
      imageUrl: phase1.photo_after_url,
      metaLines: meta,
      anomalies: phase1.photo_after_is_anomaly ? phase1.photo_after_anomaly_reasons || [] : [],
    });
  }

  if (phase1?.signature_url) {
    const meta: string[] = [];
    if (phase1.signature_captured_at) {
      meta.push(`Ditandatangani: ${new Date(phase1.signature_captured_at).toLocaleString('id-ID')} WIB`);
    }
    if (phase1.signature_uploader) {
      meta.push(`Petugas: ${phase1.signature_uploader}`);
    }
    items.push({
      key: 'phase1_signature',
      title: 'Tanda Tangan Digital BAST Pelanggan',
      category: 'Tahap 1: Pengerjaan',
      imageUrl: phase1.signature_url,
      isSignature: true,
      metaLines: meta,
      anomalies: phase1.signature_is_anomaly ? phase1.signature_anomaly_reasons || [] : [],
    });
  }

  const hasTechnicalDetails = Boolean(
    phase1?.odp_code ||
      phase1?.odp_name ||
      phase1?.odp_port ||
      phase1?.onu_index ||
      phase1?.optical_power ||
      phase1?.resolution_category_label ||
      phase1?.completion_notes
  );
  if (hasTechnicalDetails) {
    const meta: string[] = [];
    if (phase1?.odp_name || phase1?.odp_code) {
      meta.push(
        `ODP: ${phase1.odp_code || phase1.odp_name}${phase1.odp_port ? ` • Port #${phase1.odp_port}` : ''}`
      );
    }
    if (phase1?.onu_index) meta.push(`ONU: ${phase1.onu_index}`);
    if (phase1?.optical_power !== null && phase1?.optical_power !== undefined && phase1?.optical_power !== '') {
      meta.push(`Redaman OPM: ${phase1.optical_power} dBm`);
    }
    if (phase1?.resolution_category_label) {
      meta.push(`Kategori Perbaikan: ${phase1.resolution_category_label}`);
    }
    if (phase1?.completion_notes) {
      meta.push(`Catatan: ${phase1.completion_notes}`);
    }
    items.push({
      key: 'phase1_technical',
      title: 'Parameter Teknis & Catatan Penyelesaian',
      category: 'Tahap 1: Pengerjaan',
      metaLines: meta,
      anomalies: phase1?.has_port_conflict ? ['Terdeteksi konflik penggunaan Port ODP'] : [],
    });
  }

  if (Array.isArray(attendances)) {
    for (const att of attendances) {
      const meta: string[] = [];
      if (att.captured_at || att.received_at) {
        meta.push(`Waktu Absen: ${new Date(att.captured_at || att.received_at).toLocaleString('id-ID')} WIB`);
      }
      if (att.distance_meters !== null && att.distance_meters !== undefined) {
        meta.push(`Jarak ke Pelanggan: ${Math.round(Number(att.distance_meters))} meter`);
      }
      if (att.lat !== undefined && att.lng !== undefined) {
        meta.push(`GPS: ${att.lat}, ${att.lng} (±${att.accuracy ? Math.round(att.accuracy) : 0}m)`);
      }
      items.push({
        key: `attendance:${att.id}`,
        title: `Absensi Selfie & GPS — ${att.user_name || `Teknisi #${att.user_id}`}`,
        category: 'Tahap 2: Absensi di Lokasi',
        imageUrl: att.selfie_url,
        metaLines: meta,
        anomalies: att.is_anomaly ? att.anomaly_reasons || [] : [],
        geofenceStatus: att.geofence_status,
      });
    }
  }

  return items;
}

const renderGeofenceBadge = (status: string) => {
  switch (status) {
    case 'inside':
      return (
        <Badge className="bg-emerald-500/10 text-emerald-600 border border-emerald-300 text-[10px]">
          Radius Aman (&le;50m)
        </Badge>
      );
    case 'outside':
      return (
        <Badge className="bg-rose-500/10 text-rose-600 border border-rose-300 text-[10px]">
          Di Luar Titik (&gt;50m)
        </Badge>
      );
    case 'low_accuracy':
      return (
        <Badge className="bg-amber-500/10 text-amber-600 border border-amber-300 text-[10px]">
          Akurasi Rendah (&gt;100m)
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-muted-foreground text-[10px]">
          Belum Terverifikasi
        </Badge>
      );
  }
};

interface AdminEvidenceReviewCardProps {
  ticketType: 'psb' | 'complaint';
  ticketId: number;
  adminEvidenceApprovals?: AdminEvidenceApprovalsMap;
  phase1: any;
  attendances: any[];
  isTicketFinalizedByAdmin: boolean;
  canSolveTicket?: boolean;
  isSolvingTicket?: boolean;
  solveLabel?: string;
  onSolveTicket?: () => void;
  onPreviewImage: (payload: { open: boolean; url: string; title: string }) => void;
  onAfterChange?: () => void;
}

export const AdminEvidenceReviewCard: React.FC<AdminEvidenceReviewCardProps> = ({
  ticketType,
  ticketId,
  adminEvidenceApprovals = {},
  phase1,
  attendances,
  isTicketFinalizedByAdmin,
  canSolveTicket = false,
  isSolvingTicket = false,
  solveLabel,
  onSolveTicket,
  onPreviewImage,
  onAfterChange,
}) => {
  const queryClient = useQueryClient();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectTargetItem, setRejectTargetItem] = useState<{ key: string; title: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const items = useMemo(() => buildAdminEvidenceItems(phase1, attendances), [phase1, attendances]);
  const approvedCount = items.filter((i) => adminEvidenceApprovals[i.key]?.status === 'approved').length;
  const rejectedCount = items.filter((i) => adminEvidenceApprovals[i.key]?.status === 'rejected').length;
  const allApproved = items.length === 0 || approvedCount === items.length;

  const reviewEvidenceMutation = useMutation({
    mutationFn: async (payload: {
      item_keys: string[];
      decision: 'approved' | 'rejected' | 'pending';
      note?: string;
    }) => {
      return await apiClient.post(`/work-orders/${ticketType}/${ticketId}/evidence/review`, payload);
    },
    onSuccess: (res: any) => {
      const nextApprovals = res?.admin_evidence_approvals ?? res?.data?.admin_evidence_approvals;
      if (nextApprovals !== undefined) {
        queryClient.setQueryData(['ticketUnifiedDetail', ticketType, ticketId], (old: any) => {
          if (!old || typeof old !== 'object') return old;
          return {
            ...old,
            ticket: old.ticket
              ? { ...old.ticket, admin_evidence_approvals: nextApprovals }
              : old.ticket,
          };
        });
      }
      toast.success(res?.message || 'Tinjauan bukti Admin berhasil disimpan.');
      setRejectModalOpen(false);
      setRejectTargetItem(null);
      setRejectReason('');
      queryClient.invalidateQueries({ queryKey: ['ticketUnifiedDetail', ticketType, ticketId] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'work-orders'] });
      onAfterChange?.();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Gagal menyimpan keputusan tinjauan bukti.');
    },
  });

  return (
    <>
      <div className="p-5 rounded-2xl border border-primary/25 bg-card/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/70">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <h4 className="text-xs sm:text-sm font-bold text-foreground">
                {ADMIN_EVIDENCE_REVIEW_LABELS.cardTitle}
              </h4>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {ADMIN_EVIDENCE_REVIEW_LABELS.cardSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Badge
              className={`text-[11px] font-semibold border ${
                items.length > 0 && allApproved
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                  : 'bg-primary/10 text-primary border-primary/25'
              }`}
            >
              {ADMIN_EVIDENCE_REVIEW_LABELS.progressPrefix} {approvedCount}/{items.length}{' '}
              {ADMIN_EVIDENCE_REVIEW_LABELS.progressSuffix}
            </Badge>

            {!isTicketFinalizedByAdmin && items.length > 0 && !allApproved && (
              <Button
                type="button"
                size="sm"
                disabled={reviewEvidenceMutation.isPending}
                onClick={() =>
                  reviewEvidenceMutation.mutate({
                    item_keys: items.map((i) => i.key),
                    decision: 'approved',
                  })
                }
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 mr-1" />
                {reviewEvidenceMutation.isPending && (reviewEvidenceMutation.variables?.item_keys?.length ?? 0) > 1
                  ? ADMIN_EVIDENCE_REVIEW_LABELS.approveAllPending
                  : ADMIN_EVIDENCE_REVIEW_LABELS.approveAll}
              </Button>
            )}

            {!isTicketFinalizedByAdmin && allApproved && onSolveTicket && (
              <Button
                type="button"
                size="sm"
                disabled={!canSolveTicket || isSolvingTicket}
                onClick={onSolveTicket}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 font-semibold cursor-pointer disabled:opacity-50"
                title={
                  !canSolveTicket
                    ? 'Menunggu validasi QA/PIC (kecuali batas waktu 15 menit terlewat)'
                    : 'Selesaikan dan tutup tiket secara resmi'
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                {isSolvingTicket ? 'Menutup Tiket...' : (solveLabel || 'Selesaikan & Tutup Tiket')}
              </Button>
            )}
          </div>
        </div>

        {items.length > 0 && (
          <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${Math.round((approvedCount / items.length) * 100)}%` }}
            />
          </div>
        )}

        {items.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-border bg-muted/20 text-xs text-muted-foreground">
            {ADMIN_EVIDENCE_REVIEW_LABELS.emptyEvidence}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const approval = adminEvidenceApprovals[item.key];
              const status = approval?.status || 'pending';
              const isApproved = status === 'approved';
              const isRejected = status === 'rejected';

              return (
                <div
                  key={item.key}
                  className={`p-3.5 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 ${
                    isApproved
                      ? 'border-emerald-500/35 bg-emerald-500/5'
                      : isRejected
                      ? 'border-rose-500/35 bg-rose-500/5'
                      : 'border-border bg-muted/20'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`w-20 h-20 rounded-xl border border-border overflow-hidden shrink-0 flex items-center justify-center ${
                        item.isSignature ? 'bg-white p-1.5' : 'bg-muted/40'
                      }`}
                    >
                      {item.imageUrl && !failedImages[item.key] ? (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            onPreviewImage({
                              open: true,
                              url: item.imageUrl!,
                              title: item.title,
                            })
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onPreviewImage({
                                open: true,
                                url: item.imageUrl!,
                                title: item.title,
                              });
                            }
                          }}
                          className="w-full h-full relative group cursor-pointer flex items-center justify-center"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className={`w-full h-full ${item.isSignature ? 'object-contain' : 'object-cover'}`}
                            onError={() => setFailedImages((prev) => ({ ...prev, [item.key]: true }))}
                          />
                          <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                            <Maximize2 className="w-4 h-4" />
                          </div>
                        </div>
                      ) : item.imageUrl && failedImages[item.key] ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewImage({
                              open: true,
                              url: item.imageUrl!,
                              title: item.title,
                            })
                          }
                          className="w-full h-full flex flex-col items-center justify-center text-amber-600 dark:text-amber-400 text-[10px] gap-1"
                        >
                          <FileWarning className="w-4 h-4" />
                          <span>Buka</span>
                        </button>
                      ) : (
                        <Wrench className="w-6 h-6 text-primary" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground">{item.title}</span>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {item.category}
                        </Badge>
                        {item.geofenceStatus && renderGeofenceBadge(item.geofenceStatus)}
                      </div>

                      {item.metaLines.length > 0 && (
                        <div className="text-[11px] text-muted-foreground space-y-0.5">
                          {item.metaLines.map((line, i) => (
                            <p key={i} className="break-words">
                              {line}
                            </p>
                          ))}
                        </div>
                      )}

                      {item.anomalies.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {item.anomalies.map((reason, idx) => (
                            <Badge key={idx} variant="destructive" className="text-[10px] py-0">
                              {reason}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        {isApproved ? (
                          <Badge className="bg-emerald-600 text-white text-[10px] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {ADMIN_EVIDENCE_REVIEW_LABELS.statusApproved}
                          </Badge>
                        ) : isRejected ? (
                          <Badge variant="destructive" className="text-[10px] flex items-center gap-1">
                            <XCircle className="w-3 h-3" />
                            {ADMIN_EVIDENCE_REVIEW_LABELS.statusRejected}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-700 text-[10px]"
                          >
                            {ADMIN_EVIDENCE_REVIEW_LABELS.statusPending}
                          </Badge>
                        )}

                        {approval?.reviewed_by_name && (
                          <span className="text-[11px] text-muted-foreground">
                            oleh <strong className="text-foreground">{approval.reviewed_by_name}</strong>
                            {approval.reviewed_at ? ` • ${new Date(approval.reviewed_at).toLocaleString('id-ID')}` : ''}
                            {approval.note ? ` • "${approval.note}"` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Slot Aksi: Bila sudah ditinjau/approved, tombol hilang dan berubah menjadi status Approved */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {isApproved ? (
                      <Badge className="bg-emerald-600 text-white text-xs px-3 py-1.5 font-semibold flex items-center gap-1.5 shadow-xs">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approved
                      </Badge>
                    ) : !isTicketFinalizedByAdmin ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={reviewEvidenceMutation.isPending}
                          onClick={() =>
                            reviewEvidenceMutation.mutate({
                              item_keys: [item.key],
                              decision: 'approved',
                            })
                          }
                          className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" />
                          {ADMIN_EVIDENCE_REVIEW_LABELS.approveItem}
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={reviewEvidenceMutation.isPending}
                          onClick={() => {
                            setRejectTargetItem({ key: item.key, title: item.title });
                            setRejectReason(approval?.status === 'rejected' && approval?.note ? approval.note : '');
                            setRejectModalOpen(true);
                          }}
                          className="h-8 text-xs text-rose-600 dark:text-rose-400 border-rose-300 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          {ADMIN_EVIDENCE_REVIEW_LABELS.rejectItem}
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!isTicketFinalizedByAdmin && items.length > 0 && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              rejectedCount > 0
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                : allApproved
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
            }`}
          >
            {rejectedCount > 0 ? (
              <AlertOctagon className="w-4 h-4 shrink-0" />
            ) : allApproved ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Info className="w-4 h-4 shrink-0" />
            )}
            <span>
              {rejectedCount > 0
                ? ADMIN_EVIDENCE_REVIEW_LABELS.rejectedHint
                : allApproved
                ? ADMIN_EVIDENCE_REVIEW_LABELS.readyToSolveHint
                : ADMIN_EVIDENCE_REVIEW_LABELS.needAllApprovedHint}
            </span>
          </div>
        )}
      </div>

      {/* Modal Penolakan Item Bukti */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectTargetItem) return;
              if (rejectReason.trim().length < 5) {
                toast.error('Alasan penolakan bukti minimal 5 karakter.');
                return;
              }
              reviewEvidenceMutation.mutate({
                item_keys: [rejectTargetItem.key],
                decision: 'rejected',
                note: rejectReason.trim(),
              });
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-foreground">
                {ADMIN_EVIDENCE_REVIEW_LABELS.rejectDialogTitle}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {rejectTargetItem ? `Item: ${rejectTargetItem.title}. ` : ''}
                {ADMIN_EVIDENCE_REVIEW_LABELS.rejectDialogDescription}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2 py-1">
              <label className="text-xs font-semibold text-foreground">
                {ADMIN_EVIDENCE_REVIEW_LABELS.rejectReasonLabel}
              </label>
              <textarea
                className="w-full px-3 py-2 rounded-xl border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
                rows={3}
                placeholder={ADMIN_EVIDENCE_REVIEW_LABELS.rejectReasonPlaceholder}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setRejectModalOpen(false)}>
                {ACTIONS.cancel}
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-rose-600 hover:bg-rose-700 text-white"
                disabled={reviewEvidenceMutation.isPending}
              >
                {reviewEvidenceMutation.isPending ? 'Menyimpan...' : ADMIN_EVIDENCE_REVIEW_LABELS.rejectSubmit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
