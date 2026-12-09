import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  Phone,
  MapPin,
  Calendar,
  Clock,
  ShieldAlert,
  Send,
  Wrench,
  CheckCircle2,
  XCircle,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  Globe,
  FileText,
  AlertTriangle,
  UserCheck,
  Users,
  CheckCheck,
  Copy,
  Check,
  ExternalLink,
  Camera,
  History,
  Info,
  ZoomIn,
  MessageSquare,
  AlertOctagon,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Textarea } from '../ui/textarea';
import { useAuth } from '../../context/AuthContext';
import {
  useComplaintDetail,
  useResolveRemoteComplaint,
  useVerifyCloseComplaint,
  useReturnComplaint,
  useCancelComplaint,
  useReopenComplaint,
  useAddComplaintNote,
  useTeknisiStartComplaint,
  useTeknisiPendingCustomer,
  useTeknisiResumeComplaint,
  useTeknisiResolveComplaint,
  useTeknisiPhase1Complaint,
} from '../../hooks/useComplaints';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { ComplaintPriorityBadge } from './ComplaintPriorityBadge';
import { SlaCountdown } from './SlaCountdown';
import { ComplaintAssignModal } from './ComplaintAssignModal';
import { ComplaintReasonModal } from './ComplaintReasonModal';
import { ComplaintVerifyModal } from './ComplaintVerifyModal';
import { QaCountdownBadge } from '../../../../shared/ui/QaCountdownBadge';
import { ComplaintEvidenceGallery } from './ComplaintEvidenceGallery';
import { ComplaintTimeline } from './ComplaintTimeline';
import { TeknisiResolveModal } from './TeknisiResolveModal';
import { TeknisiAttendanceModal } from './TeknisiAttendanceModal';
import { ComplaintAttendanceCard } from './ComplaintAttendanceCard';
import { AffectedCustomersTab } from './AffectedCustomersTab';
import { formatDate } from '../../lib/formatters';
import { resolveImgUrl } from '../../lib/printBastHelper';
import { DetailLayout, DetailTab } from '../../../../shared/ui/DetailLayout';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import { AdminEvidenceReviewModal } from '../common/AdminEvidenceReviewModal';
import { ACTIONS } from '../../../../shared/i18n/id';
import { toast } from 'sonner';
import type { ResolutionCategory } from '../../types/complaint';

export const ComplaintDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isSuperadmin: authIsSuperadmin, can } = useAuth();

  const isInvalidId = !id || id === 'id' || id === ':id' || id === 'undefined';

  // Redirect instantly if path is literally ':id' or 'id'
  React.useEffect(() => {
    if (isInvalidId) {
      navigate('/complaints', { replace: true });
    }
  }, [isInvalidId, navigate]);

  if (isInvalidId) {
    return null;
  }

  const isSuperadmin =
    Boolean(authIsSuperadmin) ||
    user?.role?.toLowerCase() === 'superadmin' ||
    user?.roles?.some((r: any) => (typeof r === 'string' ? r : r?.name)?.toLowerCase() === 'superadmin');

  const isAdmin =
    isSuperadmin ||
    user?.role?.toLowerCase() === 'admin' ||
    user?.roles?.some((r: any) => (typeof r === 'string' ? r : r?.name)?.toLowerCase() === 'admin') ||
    (typeof can === 'function' && (can('complaints.view') || can('complaints.manage')));

  const isTeknisi =
    user?.role?.toLowerCase() === 'teknisi' ||
    user?.roles?.some((r: any) => (typeof r === 'string' ? r : r?.name)?.toLowerCase() === 'teknisi');

  const canAssign =
    isSuperadmin ||
    isAdmin ||
    user?.permissions?.includes('complaints.assign') ||
    (typeof can === 'function' && can('complaints.assign'));
  const canReview =
    isSuperadmin ||
    isAdmin ||
    user?.permissions?.includes('complaints.review') ||
    (typeof can === 'function' && can('complaints.review'));

  const { data: complaint, isLoading, refetch } = useComplaintDetail(id);

  // Active Tab state for DetailLayout
  const [activeTab, setActiveTab] = useState<string>('summary');

  // Copy ticket number state
  const [copied, setCopied] = useState(false);
  const handleCopyTicket = (ticketNum?: string) => {
    if (!ticketNum) return;
    navigator.clipboard.writeText(ticketNum);
    setCopied(true);
    toast.success('Nomor tiket berhasil disalin');
    setTimeout(() => setCopied(false), 2000);
  };

  // Image preview modal state
  const [previewImage, setPreviewImage] = useState<{ open: boolean; url: string; title: string }>({
    open: false,
    url: '',
    title: '',
  });

  // Modals state
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [isUnifiedModalOpen, setIsUnifiedModalOpen] = useState(false);
  const [isTeknisiResolveModalOpen, setIsTeknisiResolveModalOpen] = useState(false);
  const [isTeknisiAttendanceModalOpen, setIsTeknisiAttendanceModalOpen] = useState(false);
  const [reasonModalState, setReasonModalState] = useState<{
    isOpen: boolean;
    type: 'cancel' | 'return' | 'reopen' | 'pending';
    title: string;
    description: string;
    confirmVariant?: 'default' | 'destructive';
  }>({
    isOpen: false,
    type: 'cancel',
    title: '',
    description: '',
  });

  const [isResolveRemoteModalOpen, setIsResolveRemoteModalOpen] = useState(false);
  const [remoteResolutionCategory, setRemoteResolutionCategory] = useState<ResolutionCategory>('config_issue');
  const [remoteNotes, setRemoteNotes] = useState('');

  // Internal Note state
  const [newNote, setNewNote] = useState('');

  // Mutations
  const resolveRemoteMutation = useResolveRemoteComplaint();
  const verifyCloseMutation = useVerifyCloseComplaint();
  const returnMutation = useReturnComplaint();
  const cancelMutation = useCancelComplaint();
  const reopenMutation = useReopenComplaint();
  const resumeMutation = useTeknisiResumeComplaint();
  const teknisiStartMutation = useTeknisiStartComplaint();
  const teknisiPendingMutation = useTeknisiPendingCustomer();
  const teknisiResolveMutation = useTeknisiResolveComplaint();
  const teknisiPhase1Mutation = useTeknisiPhase1Complaint();
  const addNoteMutation = useAddComplaintNote();

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat detail tiket pengaduan...</p>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Tiket Tidak Ditemukan</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Tiket pengaduan yang Anda cari tidak tersedia atau telah dihapus.
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/complaints')}>
          Kembali ke Daftar
        </Button>
      </div>
    );
  }

  // Handle Reason Modal Submission
  const handleReasonSubmit = async (reason: string) => {
    if (!complaint) return;
    if (reasonModalState.type === 'cancel') {
      await cancelMutation.mutateAsync({ id: complaint.id, reason });
    } else if (reasonModalState.type === 'return') {
      await returnMutation.mutateAsync({ id: complaint.id, reason });
    } else if (reasonModalState.type === 'reopen') {
      await reopenMutation.mutateAsync({ id: complaint.id, reason });
    } else if (reasonModalState.type === 'pending') {
      await teknisiPendingMutation.mutateAsync({ id: complaint.id, reason });
    }
  };

  // Handle Remote Resolve Submission
  const handleResolveRemote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaint) return;
    await resolveRemoteMutation.mutateAsync({
      id: complaint.id,
      payload: {
        resolution_category: remoteResolutionCategory,
        notes: remoteNotes.trim() || undefined,
      },
    });
    setIsResolveRemoteModalOpen(false);
  };

  // Handle Add Note
  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !complaint) return;
    await addNoteMutation.mutateAsync({
      id: complaint.id,
      content: newNote.trim(),
      isInternal: true,
    });
    setNewNote('');
  };

  const isClosed = complaint.status === 'closed';
  const isCancelled = complaint.status === 'cancelled';
  const isAdminFinalized = Boolean(complaint.is_admin_finalized ?? (isClosed || isCancelled));
  const isWaitingReview =
    !isAdminFinalized &&
    (complaint.lifecycle_stage === 'qa_review' ||
      complaint.lifecycle_stage === 'admin_approval' ||
      complaint.status === 'resolved' ||
      (complaint.status === 'phase_1_completed' && Boolean(complaint.all_team_members_attended)));

  const evidenceObj =
    (complaint as any).evidence ||
    complaint.current_assignment?.evidence;

  const evidencePhotos =
    evidenceObj?.photos ||
    (complaint as any).photos ||
    [];

  const hasEvidence =
    Boolean(evidenceObj) ||
    evidencePhotos.length > 0 ||
    Boolean(complaint.resolution_category) ||
    Boolean(complaint.phase_1_completed_at);

  const isQaApproved = complaint.review_status === 'approved' || Boolean((complaint as any).reviewed_by_id);
  const isQaExpired = Boolean(
    complaint.is_qa_expired ||
    complaint.qa_bypassed_timeout ||
    (complaint.qa_deadline_at && new Date(complaint.qa_deadline_at).getTime() <= Date.now() && !isQaApproved)
  );
  const canAdminSolve = isQaApproved || isSuperadmin || isQaExpired;

  const isMassOutage = Boolean(
    complaint.is_mass ||
    (complaint as any).is_mass_outage ||
    ((complaint as any).affected_customers && (complaint as any).affected_customers.length > 0)
  );

  // Tabs for DetailLayout (matching Work Order detail)
  const tabs: DetailTab[] = [
    {
      id: 'summary',
      label: 'Ringkasan',
      icon: Info,
    },
    {
      id: 'assignment',
      label: 'Penugasan Tim',
      icon: Users,
    },
    {
      id: 'evidence',
      label: 'Bukti & Absensi',
      icon: Camera,
    },
    {
      id: 'history',
      label: 'Riwayat & Catatan',
      icon: History,
      count: complaint.notes?.length || 0,
    },
    ...(isMassOutage
      ? [
          {
            id: 'affected_customers',
            label: 'Pelanggan Terdampak',
            icon: ShieldAlert,
            count: (complaint as any).affected_customers?.length || 0,
          },
        ]
      : []),
  ];

  // 1. HEADER COMPONENT (matching Work Order detail)
  const headerContent = (
    <div className="space-y-4">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center space-x-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <button
          type="button"
          onClick={() => navigate('/complaints')}
          className="hover:text-foreground transition-colors hover:underline"
        >
          Tiket Pengaduan
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
        <span className="font-medium text-foreground font-mono">{complaint.ticket_number}</span>
      </nav>

      {/* Main Header Box */}
      <div className="p-5 rounded-2xl border border-border bg-card/95 text-card-foreground shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold font-mono tracking-tight text-foreground flex items-center gap-1.5">
                {complaint.ticket_number}
                <button
                  type="button"
                  onClick={() => handleCopyTicket(complaint.ticket_number)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded transition-colors"
                  title="Salin nomor tiket"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </h1>

              {/* Status Badge */}
              <ComplaintStatusBadge
                status={complaint.status}
                lifecycleStage={complaint.lifecycle_stage}
                lifecycleLabel={complaint.lifecycle_label}
                reviewStatus={complaint.review_status}
                isQaExpired={complaint.is_qa_expired}
                isAdminFinalized={isAdminFinalized}
                isRework={complaint.is_rework}
              />

              {/* Priority Badge */}
              <ComplaintPriorityBadge priority={complaint.priority} />

              {/* Category Badge */}
              <Badge variant="outline" className="text-[11px] font-semibold capitalize bg-muted/50 border-border">
                {complaint.category?.replace(/_/g, ' ') || 'Gangguan'}
              </Badge>

              {/* QA Countdown Badge if active */}
              {(complaint.qa_deadline_at || complaint.qa_bypassed_timeout || complaint.is_qa_expired) && (
                <QaCountdownBadge
                  deadlineAt={complaint.qa_deadline_at}
                  isExpired={isQaExpired}
                  bypassedTimeout={complaint.qa_bypassed_timeout}
                  reviewStatus={complaint.review_status}
                  size="sm"
                  onExpire={() => {
                    if (!isQaExpired && !complaint.qa_bypassed_timeout) {
                      refetch();
                    }
                  }}
                />
              )}
            </div>

            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-muted-foreground" />
                Pelanggan: <strong className="text-foreground font-semibold">{complaint.customer_name}</strong>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                Area: <span className="text-foreground">{complaint.area || '-'}</span>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                Dibuat {formatDate(complaint.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* SLA Indicator Card */}
        <div className="flex items-center gap-3 bg-muted/40 px-3.5 py-2 rounded-xl border border-border shrink-0 self-start md:self-center">
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">
              Target SLA
            </span>
            <span className="text-xs font-medium text-foreground">
              {complaint.sla_resolve_due_at ? formatDate(complaint.sla_resolve_due_at) : 'Standar'}
            </span>
          </div>
          <div className="h-7 w-px bg-border" />
          <SlaCountdown
            dueAt={complaint.sla_resolve_due_at}
            isPaused={complaint.status === 'pending_customer' || Boolean(complaint.is_sla_paused)}
            pauseReasonType={complaint.sla_pause_reason_type ?? (complaint.status === 'pending_customer' ? 'customer' : null)}
            isBreached={complaint.is_sla_breached}
            isAdminFinalized={isAdminFinalized}
            isResolved={isAdminFinalized}
            isCancelled={complaint.status === 'cancelled'}
          />
        </div>
      </div>
    </div>
  );

  // 2. ACTION BAR (CONTEXT-AWARE ACTIONS FOR ADMIN & TEKNISI)
  const actionBarContent = (
    <div className="space-y-4">
      {/* Admin Action Bar */}
      {(isAdmin || isSuperadmin) && !isAdminFinalized && !isCancelled && (
        <div className="bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase text-indigo-950 dark:text-indigo-200 tracking-wider">
              Tindakan Tiket ({complaint.lifecycle_label || complaint.status}):
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Action for OPEN */}
            {complaint.status === 'open' && (
              <>
                {canAssign && (
                  complaint.category !== 'billing' ? (
                    <Button
                      size="sm"
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 font-semibold shadow-xs"
                      onClick={() => setIsAssignModalOpen(true)}
                    >
                      <UserCheck className="w-3.5 h-3.5 mr-1.5" />
                      Tugaskan Tim {isSuperadmin ? '(Manual/Auto)' : '(Round Robin)'}
                    </Button>
                  ) : (
                    <span className="text-xs text-amber-700 dark:text-amber-400 font-medium bg-amber-100 dark:bg-amber-950/60 px-2.5 py-1 rounded">
                      Billing diselesaikan mandiri
                    </span>
                  )
                )}

                {canReview && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="bg-card text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-xs h-8 font-semibold"
                      onClick={() => setIsResolveRemoteModalOpen(true)}
                    >
                      <Globe className="w-3.5 h-3.5 mr-1.5" />
                      Selesai Remote
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs h-8"
                      onClick={() =>
                        setReasonModalState({
                          isOpen: true,
                          type: 'cancel',
                          title: 'Batalkan Tiket Pengaduan',
                          description: 'Masukkan alasan pembatalan tiket pengaduan pelanggan ini.',
                          confirmVariant: 'destructive',
                        })
                      }
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1.5" />
                      Batalkan
                    </Button>
                  </>
                )}
              </>
            )}

            {/* Action for IN_PROGRESS */}
            {complaint.status === 'in_progress' && (
              <Button
                size="sm"
                variant="outline"
                className="bg-card text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-xs h-8 font-semibold"
                onClick={() =>
                  setReasonModalState({
                    isOpen: true,
                    type: 'pending',
                    title: 'Pending Menunggu Pelanggan',
                    description: 'SLA timer akan dijeda hingga pengerjaan dilanjutkan kembali.',
                  })
                }
              >
                <PauseCircle className="w-3.5 h-3.5 mr-1.5" />
                Pending Pelanggan
              </Button>
            )}

            {/* Action for PENDING_CUSTOMER */}
            {complaint.status === 'pending_customer' && (
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 font-semibold shadow-xs"
                onClick={() => resumeMutation.mutate(complaint.id)}
                disabled={resumeMutation.isPending}
              >
                <PlayCircle className="w-3.5 h-3.5 mr-1.5" />
                Lanjutkan Pengerjaan (Lanjut SLA)
              </Button>
            )}

            {/* Action for QA/Admin Review (Tinjauan 1 QA 15 mnt -> Tinjauan 2 Admin, atau 1x Tinjauan Langsung Admin) */}
            {isWaitingReview && canReview && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-card text-primary border-primary/40 hover:bg-primary/10 text-xs h-8 font-semibold"
                  onClick={() => setIsUnifiedModalOpen(true)}
                  title="Buka panel tinjauan per bukti kerja & absensi GPS"
                >
                  <ShieldCheck className="w-4 h-4 mr-1.5" />
                  Tinjau Bukti &amp; Approval
                </Button>

                <Button
                  size="sm"
                  disabled={!canAdminSolve}
                  className={`${
                    !canAdminSolve
                      ? 'bg-muted text-muted-foreground cursor-not-allowed border border-border'
                      : isQaExpired && !isQaApproved
                      ? 'bg-amber-600 hover:bg-amber-700 text-white font-semibold'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold'
                  } text-xs h-8 shadow-xs`}
                  onClick={() => setIsVerifyModalOpen(true)}
                  title={
                    !canAdminSolve
                      ? 'Menunggu Tinjauan 1 QA/PIC (maks. 15 menit). Jika 15 menit terlewat, otomatis dialihkan ke Tinjauan Langsung Admin.'
                      : isQaExpired && !isQaApproved
                      ? 'Tinjauan 15 menit QA terlewat. Setujui langsung oleh Admin (Tanpa Approval PIC).'
                      : 'Tinjauan 2: Setujui bukti & selesaikan tiket resmi.'
                  }
                >
                  <CheckCheck className="w-4 h-4 mr-1.5" />
                  {isQaExpired && !isQaApproved
                    ? ACTIONS.solveWithoutQa
                    : ACTIONS.solveTicket}
                </Button>

                {!canAdminSolve && (
                  <span className="text-[11px] text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 px-2.5 py-1 rounded-md flex items-center gap-1.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
                    Tinjauan 1 QA/PIC (otomatis ke Admin setelah 15 mnt)
                  </span>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  className="bg-card text-amber-800 dark:text-amber-400 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-xs h-8 font-semibold"
                  onClick={() =>
                    setReasonModalState({
                      isOpen: true,
                      type: 'return',
                      title: 'Tidak Approve — Minta Ulang (Rework ke Teknisi)',
                      description: 'Tuliskan alasan perbaikan ulang agar tiket dikembalikan ke tab Dikerjakan (SLA lanjut berjalan).',
                    })
                  }
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                  Minta Ulang (Rework ke Teknisi)
                </Button>
              </>
            )}

            {/* Cancel fallback */}
            {['assigned', 'in_progress'].includes(complaint.status) && canReview && (
              <Button
                size="sm"
                variant="ghost"
                className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs h-8"
                onClick={() =>
                  setReasonModalState({
                    isOpen: true,
                    type: 'cancel',
                    title: 'Batalkan Tiket Pengaduan',
                    description: 'Masukkan alasan pembatalan tiket pengaduan ini.',
                    confirmVariant: 'destructive',
                  })
                }
              >
                <XCircle className="w-3.5 h-3.5 mr-1.5" />
                Batalkan Tiket
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Field Technician Action Bar */}
      {isTeknisi && !isAdmin && !isClosed && !isCancelled && (
        <div className="bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase text-emerald-950 dark:text-emerald-300 tracking-wider">
              Aksi Teknisi Lapangan ({complaint.status.toUpperCase()}):
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {complaint.status === 'assigned' && (
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 font-semibold shadow-xs"
                onClick={async () => {
                  await teknisiStartMutation.mutateAsync(complaint.id);
                  refetch();
                }}
                disabled={teknisiStartMutation.isPending}
              >
                <PlayCircle className="w-3.5 h-3.5 mr-1.5" />
                Mulai Kerja
              </Button>
            )}

            {complaint.status === 'in_progress' && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-card text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-800 hover:bg-amber-50 text-xs h-8 font-semibold"
                  onClick={() =>
                    setReasonModalState({
                      isOpen: true,
                      type: 'pending',
                      title: 'Pending Menunggu Pelanggan',
                      description: 'SLA timer akan dijeda hingga pengerjaan dilanjutkan kembali.',
                    })
                  }
                  disabled={teknisiPendingMutation.isPending}
                >
                  <PauseCircle className="w-3.5 h-3.5 mr-1.5" />
                  Pending Pelanggan
                </Button>

                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 font-semibold shadow-xs"
                  onClick={() => setIsTeknisiResolveModalOpen(true)}
                  disabled={teknisiPhase1Mutation.isPending || teknisiResolveMutation.isPending}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  Tahap 1: Selesai Teknis
                </Button>

                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 font-semibold shadow-xs"
                  onClick={() => setIsTeknisiAttendanceModalOpen(true)}
                >
                  <Users className="w-3.5 h-3.5 mr-1.5" />
                  Tahap 2: Absen Selfie
                </Button>
              </>
            )}

            {complaint.status === 'phase_1_completed' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-teal-800 dark:text-teal-300 bg-teal-100 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-3 py-1.5 rounded-md font-medium">
                  ✓ Tahap 1 Teknis Selesai &bull; Menunggu kelengkapan absensi tim.
                </span>
                <Button
                  size="sm"
                  className="bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 font-semibold shadow-xs"
                  onClick={() => setIsTeknisiAttendanceModalOpen(true)}
                >
                  <Users className="w-3.5 h-3.5 mr-1.5" />
                  Lengkapi Absen Tim (Tahap 2)
                </Button>
              </div>
            )}

            {complaint.status === 'pending_customer' && (
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 font-semibold shadow-xs"
                onClick={async () => {
                  await resumeMutation.mutateAsync(complaint.id);
                  refetch();
                }}
                disabled={resumeMutation.isPending}
              >
                <PlayCircle className="w-3.5 h-3.5 mr-1.5" />
                Lanjutkan Kerja
              </Button>
            )}

            {complaint.status === 'resolved' && !isAdminFinalized && (
              <span className="text-xs text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/50 px-3 py-1.5 rounded-md font-medium">
                ✓ Pengerjaan &amp; absensi tim lengkap. Menunggu validasi QA / approval Admin.
              </span>
            )}
          </div>
        </div>
      )}

      {/* Reopen Action Bar for CLOSED / finalized ticket (<= 72 jam kalender sesuai PRD v1.2) */}
      {(isClosed || isAdminFinalized) && (isAdmin || isSuperadmin) && (
        <div className="bg-muted/50 border border-border rounded-2xl p-4 flex items-center justify-between text-xs text-foreground">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Tiket ini telah selesai dan ditutup secara resmi.</span>
          </div>
          {(complaint as any).can_reopen !== false ? (
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-8 font-semibold text-indigo-700 dark:text-indigo-400 border-indigo-300 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
              onClick={() =>
                setReasonModalState({
                  isOpen: true,
                  type: 'reopen',
                  title: 'Buka Kembali Tiket Pengaduan',
                  description:
                    'Sesuai PRD v1.2: Buka kembali tiket maksimal 3 x 24 jam kalender sejak selesai. SLA dihitung ulang dari awal.',
                })
              }
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
              Buka Kembali (Reopen &le;72 Jam)
            </Button>
          ) : (
            <span className="text-[11px] text-muted-foreground bg-muted px-2.5 py-1 rounded border border-border">
              Batas waktu buka kembali (3 &times; 24 jam kalender) telah berakhir. Wajib buat tiket baru.
            </span>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      <DetailLayout
        header={headerContent}
        summaryCards={actionBarContent}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      >
        {/* ========================================================= */}
        {/* TAB 1: RINGKASAN */}
        {/* ========================================================= */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card 1: Data Pelanggan & Lokasi */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Informasi Pelanggan & Lokasi</h3>
                  </div>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-muted/50 border-border">
                    Area: {complaint.area || '-'}
                  </Badge>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Nama Lengkap</span>
                    <p className="text-sm font-bold text-foreground">{complaint.customer_name}</p>
                    {complaint.customer_code && (
                      <span className="text-muted-foreground font-mono text-[11px] block mt-0.5">
                        ID Pelanggan: {complaint.customer_code}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Kontak WhatsApp Pelapor</span>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-bold text-foreground text-sm flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        {complaint.customer_phone}
                      </span>
                      {complaint.customer_phone && (
                        <a
                          href={`https://wa.me/${complaint.customer_phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 underline"
                        >
                          Buka Chat WA &rarr;
                        </a>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Alamat Pemasangan Lengkap</span>
                    <p className="text-foreground leading-relaxed font-medium">{complaint.customer_address}</p>
                    {complaint.customer_lat && complaint.customer_lng && (
                      <a
                        href={`https://www.google.com/maps?q=${complaint.customer_lat},${complaint.customer_lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-primary hover:underline text-[11px] font-medium mt-2 bg-primary/10 px-2.5 py-1 rounded-md border border-primary/20"
                      >
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>Lihat di Google Maps ({complaint.customer_lat}, {complaint.customer_lng})</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Rincian Gangguan & Keluhan */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Rincian Masalah & Keluhan</h3>
                  </div>
                  {isMassOutage ? (
                    <Badge variant="destructive" className="text-[10px] font-bold flex items-center gap-1">
                      <AlertOctagon className="w-3 h-3" /> Gangguan Massal
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px] font-semibold">
                      Gangguan Individu
                    </Badge>
                  )}
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Subjek Keluhan</span>
                    <p className="font-bold text-foreground text-sm">{complaint.subject}</p>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Deskripsi Masalah</span>
                    <p className="text-foreground leading-relaxed whitespace-pre-wrap bg-muted/40 p-3 rounded-xl border border-border font-medium">
                      {complaint.description}
                    </p>
                  </div>

                  {complaint.whatsapp_message && (
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Salinan Chat WhatsApp Asli</span>
                      <div className="bg-muted/30 border border-border rounded-xl p-3 font-mono text-[11px] text-foreground/90 whitespace-pre-wrap leading-relaxed">
                        {complaint.whatsapp_message}
                      </div>
                    </div>
                  )}

                  {/* Lampiran Bukti Pelapor */}
                  {complaint.attachments && complaint.attachments.length > 0 && (
                    <div className="pt-2 border-t border-border">
                      <span className="text-muted-foreground text-[11px] block mb-2 font-medium">
                        Lampiran Foto / Screenshot Bukti Pelapor ({complaint.attachments.length}):
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {complaint.attachments.map((att: any, idx: number) => {
                          const url = typeof att === 'string' ? att : att?.url;
                          const resolvedUrl = resolveImgUrl(url);
                          return (
                            <div
                              key={idx}
                              onClick={() =>
                                setPreviewImage({
                                  open: true,
                                  url: resolvedUrl,
                                  title: `Lampiran Bukti Pelapor #${idx + 1}`,
                                })
                              }
                              className="group relative block aspect-video rounded-xl overflow-hidden border border-border bg-muted cursor-pointer hover:border-primary transition-all shadow-xs"
                            >
                              <img
                                src={resolvedUrl}
                                alt={`Lampiran ${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[11px] font-semibold gap-1">
                                <ZoomIn className="w-3.5 h-3.5" />
                                <span>Perbesar</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Card 3: Metrik SLA & Waktu Pengerjaan */}
            <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-bold text-foreground">Timeline Waktu & Status Target SLA</h3>
                </div>
                {complaint.is_sla_breached ? (
                  <Badge variant="destructive" className="text-[10px] font-bold">
                    SLA Terlewati (Breached)
                  </Badge>
                ) : isAdminFinalized ? (
                  <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-[10px] font-bold">
                    SLA Terpenuhi (Resmi)
                  </Badge>
                ) : complaint.status === 'pending_customer' || complaint.is_sla_paused ? (
                  <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[10px] font-bold">
                    {complaint.sla_pause_reason_type === 'validation'
                      ? 'SLA Dijeda (Menunggu Validasi)'
                      : 'SLA Dijeda (Pelanggan)'}
                  </Badge>
                ) : (
                  <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-[10px] font-bold">
                    SLA Aman
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">
                    Dibuat Pada
                  </span>
                  <p className="font-semibold text-foreground">{formatDate(complaint.created_at)}</p>
                  <p className="text-[11px] text-muted-foreground">Oleh {complaint.created_by_name || 'Admin'}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">
                    Target Batas SLA
                  </span>
                  <p className="font-semibold text-foreground">
                    {complaint.sla_resolve_due_at ? formatDate(complaint.sla_resolve_due_at) : '-'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isAdminFinalized
                      ? 'Timer SLA Dihentikan'
                      : complaint.status === 'pending_customer' || complaint.is_sla_paused
                      ? complaint.sla_pause_reason_type === 'validation'
                        ? 'Timer SLA Dijeda (Validasi)'
                        : 'Timer SLA Dijeda (Pelanggan)'
                      : 'Timer SLA Berjalan'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">
                    Mulai Pengerjaan
                  </span>
                  <p className="font-semibold text-foreground">
                    {complaint.started_at
                      ? formatDate(complaint.started_at)
                      : complaint.current_assignment?.started_at
                      ? formatDate(complaint.current_assignment.started_at)
                      : '-'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {complaint.current_assignment?.assigned_team || 'Tim Belum Mulai'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block tracking-wider">
                    Waktu Selesai / Ditutup
                  </span>
                  <p className="font-semibold text-foreground">
                    {complaint.closed_at
                      ? formatDate(complaint.closed_at)
                      : isAdminFinalized && complaint.resolved_at
                      ? formatDate(complaint.resolved_at)
                      : '-'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isAdminFinalized
                      ? 'Ditutup Resmi'
                      : complaint.lifecycle_label || 'Dalam Proses'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: PENUGASAN TIM */}
        {/* ========================================================= */}
        {activeTab === 'assignment' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card 1: Rincian Penugasan */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Informasi Penugasan Tim</h3>
                  </div>
                  {complaint.current_assignment?.is_manual_assignment ? (
                    <Badge variant="outline" className="text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border-rose-200">
                      Manual Assign (Superadmin)
                    </Badge>
                  ) : complaint.current_assignment ? (
                    <Badge variant="outline" className="text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-emerald-200">
                      Round Robin Otomatis
                    </Badge>
                  ) : null}
                </div>

                {complaint.current_assignment ? (
                  <div className="space-y-3.5 text-xs">
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Tim Ditugaskan</span>
                      <div className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 font-bold text-sm">
                        <Users className="w-4 h-4 text-indigo-500" />
                        <span>
                          {complaint.current_assignment.assigned_team ||
                            complaint.assigned_team ||
                            complaint.current_assignment.technician_name}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <span className="text-muted-foreground text-[11px] block mb-0.5">Waktu Penugasan</span>
                        <p className="font-semibold text-foreground">
                          {formatDate(complaint.current_assignment.assigned_at)}
                        </p>
                      </div>

                      <div>
                        <span className="text-muted-foreground text-[11px] block mb-0.5">Jadwal Kunjungan</span>
                        <p className="font-semibold text-primary">
                          {complaint.current_assignment.scheduled_visit_at
                            ? formatDate(complaint.current_assignment.scheduled_visit_at)
                            : 'Segera / Langsung'}
                        </p>
                      </div>
                    </div>

                    {complaint.current_assignment.notes && (
                      <div className="bg-muted/40 p-3 rounded-xl border border-border">
                        <span className="text-muted-foreground text-[11px] font-semibold block mb-0.5">
                          Catatan Penugasan:
                        </span>
                        <p className="text-foreground text-xs leading-relaxed font-medium">
                          {complaint.current_assignment.notes}
                        </p>
                      </div>
                    )}

                    {/* Quick Button to Change Team if Admin (hanya sebelum teknisi OTW/bekerja) */}
                    {canAssign &&
                      !isClosed &&
                      !isCancelled &&
                      ['open', 'unassigned', 'assigned'].includes(String(complaint.status || '').toLowerCase()) &&
                      !complaint.phase_1_completed_at && (
                      <div className="pt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setIsAssignModalOpen(true)}
                          className="h-8 text-xs font-semibold text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                        >
                          <Users className="w-3.5 h-3.5 mr-1.5" />
                          Ganti Tim Teknisi
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 space-y-3">
                    <Users className="w-10 h-10 text-muted-foreground mx-auto stroke-1" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Belum Ada Tim Ditugaskan</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Tiket ini belum dialokasikan ke tim teknisi lapangan.
                      </p>
                    </div>
                    {canAssign && !isClosed && !isCancelled && (
                      <Button
                        size="sm"
                        onClick={() => setIsAssignModalOpen(true)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                      >
                        <UserCheck className="w-3.5 h-3.5 mr-1.5" />
                        Tugaskan Tim Sekarang
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Card 2: Personil Teknisi Tim */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Personil Teknisi di Tim</h3>
                  </div>
                  <Badge variant="secondary" className="text-[11px] font-semibold">
                    {((complaint.current_assignment?.team_members?.length || complaint.team_members?.length) ?? 0)} Personil
                  </Badge>
                </div>

                {((complaint.current_assignment?.team_members && complaint.current_assignment.team_members.length > 0) ||
                  (complaint.team_members && complaint.team_members.length > 0)) ? (
                  <div className="space-y-2.5">
                    {(complaint.current_assignment?.team_members || complaint.team_members || []).map((m: any) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                            {m.name?.substring(0, 2).toUpperCase() || 'TK'}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              {m.name}
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Aktif" />
                            </p>
                            {m.phone && (
                              <p className="text-[11px] text-muted-foreground font-mono flex items-center gap-1 mt-0.5">
                                <Phone className="w-3 h-3" />
                                {m.phone}
                              </p>
                            )}
                          </div>
                        </div>

                        {m.phone && (
                          <a
                            href={`https://wa.me/${m.phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 underline"
                          >
                            Chat WA
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    Belum ada data anggota personil tim.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: BUKTI & ABSENSI */}
        {/* ========================================================= */}
        {activeTab === 'evidence' && (
          <div className="space-y-6">
            {/* Gallery Bukti Tahap 1: Teknis */}
            {hasEvidence ? (
              <ComplaintEvidenceGallery
                photos={evidencePhotos}
                description={evidenceObj?.description || (complaint as any).resolution_notes}
                resolutionCategory={evidenceObj?.resolution_category || complaint.resolution_category}
                submittedAt={
                  evidenceObj?.submitted_at ||
                  complaint.current_assignment?.resolved_at ||
                  complaint.phase_1_completed_at
                }
                technicianName={complaint.current_assignment?.technician_name}
                opmRedaman={evidenceObj?.opm_redaman || complaint.opm_redaman}
              />
            ) : (
              <div className="p-8 rounded-2xl border border-border bg-card text-card-foreground text-center space-y-2">
                <Camera className="w-10 h-10 text-muted-foreground mx-auto stroke-1" />
                <h4 className="text-sm font-bold text-foreground">Tahap 1: Belum Ada Bukti Teknis</h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Teknisi belum mengunggah foto modem ONT, hasil pengukuran OPM (dBm), atau dokumentasi perbaikan di lokasi pelanggan.
                </p>
              </div>
            )}

            {/* Card: Status Absensi & Selfie Tahap 2 */}
            {(complaint.status !== 'open' || complaint.assigned_team) && (
              <ComplaintAttendanceCard
                complaint={complaint}
                onOpenAttendanceModal={() => setIsTeknisiAttendanceModalOpen(true)}
              />
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: RIWAYAT & CATATAN */}
        {/* ========================================================= */}
        {activeTab === 'history' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Kolom Kiri: Lini Masa Aktivitas Tiket */}
            <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border">
                <Clock className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Lini Masa Perjalanan Tiket</h3>
              </div>
              <ComplaintTimeline logs={complaint.activity_log || (complaint as any).logs || []} />
            </div>

            {/* Kolom Kanan: Catatan Internal Tim */}
            <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-bold text-foreground">Catatan Internal Admin</h3>
                </div>
                <Badge variant="secondary" className="text-[11px] font-semibold">
                  {complaint.notes?.length || 0} Catatan
                </Badge>
              </div>

              {/* Form Input Catatan Baru */}
              <form onSubmit={handleAddNote} className="space-y-2.5">
                <Textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Tulis catatan internal untuk koordinasi tim..."
                  rows={3}
                  className="text-xs resize-none rounded-xl"
                  disabled={addNoteMutation.isPending}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={addNoteMutation.isPending || !newNote.trim()}
                    className="h-8 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                  >
                    <Send className="w-3 h-3 mr-1.5" />
                    Kirim Catatan
                  </Button>
                </div>
              </form>

              {/* Daftar Catatan Terdahulu */}
              <div className="space-y-2.5 pt-2 border-t border-border max-h-80 overflow-y-auto">
                {!complaint.notes || complaint.notes.length === 0 ? (
                  <p className="text-center text-muted-foreground text-xs py-6">
                    Belum ada catatan internal pada tiket ini.
                  </p>
                ) : (
                  complaint.notes.map((n) => (
                    <div
                      key={n.id}
                      className="bg-muted/40 p-3 rounded-xl border border-border text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground">{n.author_name}</span>
                        <span>{formatDate(n.created_at)}</span>
                      </div>
                      <p className="text-foreground leading-relaxed whitespace-pre-wrap font-medium">{n.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: PELANGGAN TERDAMPAK (GANGGUAN MASSAL) */}
        {/* ========================================================= */}
        {activeTab === 'affected_customers' && isMassOutage && (
          <AffectedCustomersTab
            incidentId={(complaint as any).incident_id}
            complaintId={complaint.id}
            customers={(complaint as any).affected_customers || []}
            canManage={canReview || isSuperadmin}
            onRefresh={refetch}
          />
        )}
      </DetailLayout>

      {/* ========================================================= */}
      {/* MODALS */}
      {/* ========================================================= */}

      {/* Modal: Penugasan Tim */}
      <ComplaintAssignModal
        isOpen={isAssignModalOpen}
        onClose={() => {
          setIsAssignModalOpen(false);
          refetch();
        }}
        complaint={complaint}
      />

      {/* Modal: Verifikasi Bukti sebelum Tutup Tiket */}
      <ComplaintVerifyModal
        isOpen={isVerifyModalOpen}
        onClose={() => setIsVerifyModalOpen(false)}
        complaint={complaint}
        onVerifyClose={async (notes) => {
          await verifyCloseMutation.mutateAsync({
            id: complaint.id,
            payload: { evidence_verified: true, notes },
          });
          refetch();
        }}
        isLoading={verifyCloseMutation.isPending}
      />

      {/* Modal: Reusable Alasan (Cancel, Return, Reopen, Pending) */}
      <ComplaintReasonModal
        isOpen={reasonModalState.isOpen}
        onClose={() => setReasonModalState((prev) => ({ ...prev, isOpen: false }))}
        onSubmit={async (reason) => {
          await handleReasonSubmit(reason);
          refetch();
        }}
        title={reasonModalState.title}
        description={reasonModalState.description}
        confirmVariant={reasonModalState.confirmVariant}
      />

      {/* Modal: Selesaikan Secara Remote */}
      {isResolveRemoteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card text-card-foreground border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-foreground">Selesaikan Secara Remote</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Gunakan jika kendala terselesaikan tanpa memerlukan teknisi lapangan (misalnya reset dari OLT, konfigurasi VLAN/IP, atau kendala billing).
            </p>

            <form onSubmit={handleResolveRemote} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-foreground mb-1.5">
                  Kategori Resolusi <span className="text-rose-500">*</span>
                </label>
                <select
                  value={remoteResolutionCategory}
                  onChange={(e) => setRemoteResolutionCategory(e.target.value as ResolutionCategory)}
                  className="w-full h-9 rounded-xl border border-border bg-card px-3 text-foreground"
                >
                  <option value="config_issue">Perbaikan Konfigurasi / IP / VLAN</option>
                  <option value="ont_reset">Reset & Rekonfigurasi OLT / ONT</option>
                  <option value="billing_resolved">Kendala Billing / Pembayaran Selesai</option>
                  <option value="customer_side">Kendala di Sisi Pelanggan</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-foreground mb-1.5">Catatan Resolusi</label>
                <Textarea
                  value={remoteNotes}
                  onChange={(e) => setRemoteNotes(e.target.value)}
                  placeholder="Deskripsikan tindakan yang telah dilakukan..."
                  rows={3}
                  className="resize-none rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsResolveRemoteModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  disabled={resolveRemoteMutation.isPending}
                >
                  Selesaikan Tiket
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Teknisi Selesai & Upload Bukti (Tahap 1) */}
      <TeknisiResolveModal
        isOpen={isTeknisiResolveModalOpen}
        onClose={() => setIsTeknisiResolveModalOpen(false)}
        complaint={complaint}
        isLoading={teknisiPhase1Mutation.isPending || teknisiResolveMutation.isPending}
        onSubmit={async (payload) => {
          await teknisiPhase1Mutation.mutateAsync({
            id: complaint.id,
            payload,
          });
          setIsTeknisiResolveModalOpen(false);
          refetch();
        }}
      />

      {/* Modal: Absensi Mandiri Teknisi (Tahap 2) */}
      <TeknisiAttendanceModal
        isOpen={isTeknisiAttendanceModalOpen}
        onClose={() => setIsTeknisiAttendanceModalOpen(false)}
        complaint={complaint}
        onSuccess={() => refetch()}
      />

      {/* Modal: Tinjauan & Approval Tiap Bukti Admin */}
      {isUnifiedModalOpen && (
        <AdminEvidenceReviewModal
          open={isUnifiedModalOpen}
          onOpenChange={(open) => {
            setIsUnifiedModalOpen(open);
            if (!open) refetch();
          }}
          ticketType="complaint"
          ticketId={complaint.id}
          onAfterSolve={() => refetch()}
        />
      )}

      {/* Modal: Zoom Bukti / Preview Foto */}
      <ImagePreviewModal
        isOpen={previewImage.open}
        imageUrl={previewImage.url}
        title={previewImage.title}
        onClose={() => setPreviewImage({ open: false, url: '', title: '' })}
      />
    </div>
  );
};

export default ComplaintDetail;
