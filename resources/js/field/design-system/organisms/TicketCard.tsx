import React from 'react';
import {
  MapPin,
  Server,
  ChevronRight,
  Lock,
  MessageCircle,
  Navigation,
  Zap,
  Wrench,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { WorkOrder } from '../../types';
import {
  isQaClosedOrApproved,
  isQaSubmitted as checkQaSubmitted,
  isQaExpiredTicket,
  isNeedsQaReview,
  isReworkTicket,
} from '../../utils/qaStatus';
import { StatusBadge } from '../molecules/StatusBadge';
import { SlaBadge, SlaState } from '../molecules/SlaBadge';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';

export interface TicketCardProps {
  workOrder: WorkOrder;
  distanceMeters?: number;
  density?: 'comfortable' | 'compact';
  onSelect: (wo: WorkOrder) => void;
  onAccept?: (wo: WorkOrder) => void;
}

export const getOperationalStatusBadge = (wo: WorkOrder) => {
  // 1. PERBAIKAN ULANG / REWORK
  if (
    isReworkTicket(wo) ||
    wo.bast_status === 'rejected_by_admin' ||
    wo.review_status === 'rejected' ||
    wo.status === 'needs_admin' ||
    (wo as any).status === 'rejected'
  ) {
    return {
      statusKey: 'rejected' as const,
      label: 'PERBAIKAN ULANG (REWORK)',
      badgeClass: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40',
      icon: <AlertCircle className="w-3 h-3 text-rose-500 dark:text-rose-400" />,
    };
  }

  // 2. SOLVED / SELESAI RESMI (Sudah disetujui Admin secara final)
  if (isQaClosedOrApproved(wo)) {
    return {
      statusKey: 'solved' as const,
      label: 'SELESAI RESMI',
      badgeClass: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
      icon: <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />,
    };
  }

  // 2a. BERMASALAH -> MENUNGGU KEPUTUSAN ADMIN
  if (wo.review_status === 'flagged') {
    return {
      statusKey: 'flagged' as const,
      label: 'BERMASALAH · ADMIN',
      badgeClass: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40',
      icon: <AlertTriangle className="w-3 h-3 text-rose-500 dark:text-rose-400" />,
    };
  }

  // 2b. LOLOS QA -> TINJAUAN 2 ADMIN
  if (wo.review_status === 'approved') {
    return {
      statusKey: 'submitted' as const,
      label: 'TINJAUAN 2 · ADMIN',
      badgeClass: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40',
      icon: <CheckCircle2 className="w-3 h-3 text-sky-600 dark:text-sky-400" />,
    };
  }

  // 2c. TINJAUAN QA TERLEWAT (>15 MENIT) -> LANGSUNG KE ADMIN
  if (isQaExpiredTicket(wo)) {
    return {
      statusKey: 'expired' as const,
      label: 'TERLEWAT · KE ADMIN',
      badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40',
      icon: <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400" />,
    };
  }

  // 2d. TINJAUAN 1 QA/PIC (BATAS 15 MENIT)
  if (isNeedsQaReview(wo)) {
    return {
      statusKey: 'review' as const,
      label: 'TINJAUAN 1 QA/PIC',
      badgeClass: 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/40',
      icon: <ShieldCheck className="w-3 h-3 text-purple-600 dark:text-purple-400" />,
    };
  }

  // 2e. PENDING / SLA DIJEDA PELANGGAN
  if (
    (wo.status as any) === 'pending_customer' ||
    wo.sla_paused ||
    wo.sla_pause_reason_type === 'waiting_customer'
  ) {
    return {
      statusKey: 'paused' as const,
      label: 'PENDING (SLA DIJEDA)',
      badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      icon: <AlertCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />,
    };
  }

  // 3. TAHAP 1 SELESAI (BELUM ABSEN TAHAP 2)
  if (wo.status === 'phase1_completed') {
    return {
      statusKey: 'in_progress' as const,
      label: 'TAHAP 1 SELESAI (ABSEN)',
      badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40',
      icon: <Wrench className="w-3 h-3 text-amber-600 dark:text-amber-400" />,
    };
  }

  // 3b. SEDANG DIKERJAKAN
  if (
    wo.status === 'on_the_way' ||
    wo.status === 'arrived' ||
    wo.status === 'in_progress'
  ) {
    return {
      statusKey: 'in_progress' as const,
      label: 'SEDANG DIKERJAKAN',
      badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/40',
      icon: <Wrench className="w-3 h-3 text-amber-600 dark:text-amber-400" />,
    };
  }

  // 4. TUGAS AKTIF
  return {
    statusKey: 'active' as const,
    label: 'AKTIF',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    icon: <Zap className="w-3 h-3 text-sky-500 fill-current" />,
  };
};

const formatMinutesToHoursText = (mins: number): string => {
  const safeMins = Math.max(0, Math.round(mins));
  const h = Math.floor(safeMins / 60);
  const m = safeMins % 60;
  if (h <= 0) return `${m}m`;
  return m > 0 ? `${h}j ${m}m` : `${h}j`;
};

export const TicketCard: React.FC<TicketCardProps> = ({
  workOrder,
  distanceMeters,
  density = 'comfortable',
  onSelect,
  onAccept,
}) => {
  // PRD v1.2 Section 3 & 7:
  // - Jam SLA hanya berjalan 08.00-20.00 WIB, Senin-Sabtu
  // - Pada 75% target terpakai -> kuning (warning); 100% -> merah (overdue)
  // - SLA PSB berhenti saat BAST ditandatangani (waktu tunggu approval Admin tidak dihitung)
  const targetMins = workOrder.sla_target_minutes || (workOrder.type === 'psb' ? 1440 : 360);
  const elapsedMins = workOrder.sla_elapsed_operational_minutes || 60;
  const usageRatio = elapsedMins / targetMins;
  const remainingMins = Math.max(0, targetMins - elapsedMins);

  const isPhase2Done =
    (workOrder as any).phase_2_done ||
    (workOrder.phase2_requirements &&
      workOrder.phase2_requirements.length > 0 &&
      workOrder.phase2_requirements.every((r) => Boolean(r.completed_at || r.waived)));

  const isRework = isReworkTicket(workOrder);
  const isQaSubmitted = checkQaSubmitted(workOrder);
  const isQaExpired = isQaExpiredTicket(workOrder);
  const isNeedsQa = isNeedsQaReview(workOrder);
  const isClosedOrApproved = isQaClosedOrApproved(workOrder);

  let slaState: SlaState = 'safe';
  let remainingText = `${formatMinutesToHoursText(remainingMins)} (08-20 WIB)`;

  if (isClosedOrApproved) {
    slaState = 'paused';
    remainingText = 'Selesai Resmi (SLA Terkunci)';
  } else if ((workOrder.status as any) === 'pending_customer' || workOrder.sla_pause_reason_type === 'customer' || workOrder.sla_pause_reason_type === 'waiting_customer') {
    slaState = 'paused';
    remainingText = 'Pelanggan';
  } else if (
    isNeedsQa ||
    isQaExpired ||
    workOrder.review_status === 'approved' ||
    workOrder.review_status === 'flagged' ||
    workOrder.is_sla_paused
  ) {
    slaState = 'paused';
    remainingText = 'Menunggu Validasi';
  } else if (workOrder.sla_paused) {
    slaState = 'paused';
    remainingText = 'Admin/NOC';
  } else if (
    workOrder.type === 'psb' &&
    (workOrder.bast_status === 'signed_at_location' ||
      workOrder.status === 'phase1_completed' ||
      workOrder.status === 'resolved')
  ) {
    slaState = 'paused';
    remainingText = 'Stop (BAST TTD)';
  } else if (usageRatio >= 1) {
    slaState = 'overdue';
    remainingText = `Lewat (${Math.round(usageRatio * 100)}%)`;
  } else if (usageRatio >= 0.75) {
    slaState = 'warning';
    remainingText = `${formatMinutesToHoursText(remainingMins)} (${Math.round(usageRatio * 100)}%)`;
  }

  // Single sequential primary action button label
  const actionLabel =
    isRework
      ? 'Perbaikan Ulang'
      : isClosedOrApproved || isQaExpired || isQaSubmitted || isNeedsQa
      ? 'Lihat Detail'
      : workOrder.status === 'assigned' || workOrder.status === 'accepted'
      ? 'Berangkat'
      : workOrder.status === 'on_the_way'
      ? 'Tiba & Kerjakan'
      : workOrder.status === 'arrived' || workOrder.status === 'in_progress'
      ? 'Isi BAST'
      : workOrder.status === 'phase1_completed' && !isPhase2Done
      ? 'Foto GPS'
      : 'Lihat Detail';

  const priorityLabel =
    workOrder.type === 'complaint' && workOrder.priority
      ? workOrder.priority === 'kritis'
        ? 'KRITIS · 3J'
        : workOrder.priority === 'tinggi'
        ? 'TINGGI · 6J'
        : 'SEDANG · 24J'
      : 'PSB · 24J OPS';

  const cleanPhone = workOrder.phone?.replace(/[^0-9]/g, '') || '';
  const waUrl = cleanPhone ? `https://wa.me/${cleanPhone.replace(/^0/, '62')}` : null;
  const mapsUrl =
    workOrder.latitude && workOrder.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${workOrder.latitude},${workOrder.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(workOrder.address)}`;

  const opStatus = getOperationalStatusBadge(workOrder);

  return (
    <article
      onClick={() => onSelect(workOrder)}
      className={`rounded-token-lg bg-surface-card border border-edge-subtle shadow-token-card hover:border-edge-focus transition cursor-pointer ${
        density === 'comfortable' ? 'p-3.5 space-y-2.5' : 'p-3 space-y-2'
      }`}
    >
      {/* Baris 1: Jenis + Nomor Tiket + Prioritas (Gangguan) + SLA */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Badge tone={workOrder.type === 'psb' ? 'info' : 'danger'} mono>
            {workOrder.type === 'psb' ? 'PSB' : 'GANGGUAN'}
          </Badge>
          {workOrder.type === 'complaint' && (workOrder.priority === 'kritis' || workOrder.priority === 'tinggi') && (
            <Badge tone={workOrder.priority === 'kritis' ? 'danger' : 'warning'} mono>
              {priorityLabel}
            </Badge>
          )}
          <span className="text-xs font-mono font-bold text-content-muted tabular-nums truncate">
            {workOrder.ticket_number}
          </span>
        </div>
        <SlaBadge state={slaState} remainingText={remainingText} />
      </div>

      {/* Baris 2: Nama Pelanggan + Status Tunggal */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-content-primary truncate">
            {workOrder.customer_name}
          </h3>
          <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 truncate">
            {workOrder.title}
            {workOrder.package_name ? ` · ${workOrder.package_name}` : ''}
          </p>
        </div>
        <div className="shrink-0">
          {isRework ? (
            <Badge tone="danger" mono>
              Perlu Perbaikan
            </Badge>
          ) : isClosedOrApproved ? (
            <Badge tone="safe" mono>
              Selesai
            </Badge>
          ) : workOrder.review_status === 'flagged' ? (
            <Badge tone="danger" mono>
              Perlu Cek Admin
            </Badge>
          ) : workOrder.review_status === 'approved' ? (
            <Badge tone="info" mono>
              Lolos QA
            </Badge>
          ) : isQaExpired ? (
            <Badge tone="warning" mono>
              Validasi Admin
            </Badge>
          ) : opStatus.statusKey === 'review' ? (
            <Badge tone="brand" mono>
              Menunggu QA
            </Badge>
          ) : (workOrder.status as any) === 'pending_customer' ? (
            <Badge tone="warning" mono>
              Pending Pelanggan
            </Badge>
          ) : (
            <StatusBadge status={workOrder.status} />
          )}
        </div>
      </div>

      {/* Baris 3: Alamat singkat */}
      <p className="text-xs text-content-secondary flex items-start gap-1.5 line-clamp-2">
        <MapPin className="w-3.5 h-3.5 text-content-muted shrink-0 mt-0.5" />
        <span>{workOrder.address}</span>
      </p>

      {/* Info ringkas QA jika perlu perhatian */}
      {isQaExpired && (
        <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          <span>Batas waktu QA habis — diteruskan ke Admin.</span>
        </div>
      )}

      {/* Baris 4: ODP + Jarak + Aksi Cepat + Tombol Utama */}
      <div className="pt-2 border-t border-edge-subtle flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-mono text-content-muted tabular-nums min-w-0 truncate">
          <Server className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="truncate font-semibold text-content-secondary">
            {workOrder.odp_name || 'ODP'}
            {workOrder.odp_port ? ` #${workOrder.odp_port}` : ''}
          </span>
          {typeof distanceMeters === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{distanceMeters}m</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 transition"
              title="Hubungi via WhatsApp"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-400 hover:bg-sky-500/25 transition"
            title="Buka Google Maps"
          >
            <Navigation className="w-4 h-4" />
          </a>

          <Button
            size="sm"
            variant={isClosedOrApproved || isQaExpired || isQaSubmitted ? 'secondary' : 'primary'}
            density={density}
            rightIcon={<ChevronRight className="w-4 h-4" />}
            onClick={() => onSelect(workOrder)}
          >
            {actionLabel}
          </Button>
        </div>
      </div>
    </article>
  );
};
