import React, { useState } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import {
  ArrowLeft,
  Server,
  User,
  Clock,
  AlertTriangle,
  Calendar,
  Loader2,
  RefreshCw,
  AlertCircle,
  Activity,
  Users,
  CheckCircle2,
  CheckCircle,
  FileCheck,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
  Check,
  MessageSquare,
  ExternalLink,
  Copy,
  ChevronRight,
  Phone,
  MapPin,
  Camera,
  History,
  Info,
  PenTool,
  ZoomIn,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/formatters';
import { resolveImgUrl } from '../../lib/printBastHelper';
import { PrintableBastModal } from '../common/PrintableBastModal';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import { DetailLayout, DetailTab } from '../../../../shared/ui/DetailLayout';
import { CustomerMap } from '../maps/CustomerMap';
import { AdminEvidenceReviewModal } from '../common/AdminEvidenceReviewModal';
import { STATUS_LABELS } from '../../../../shared/i18n/id';
import { useAuth } from '../../context/AuthContext';

const SmartImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackText?: string;
  onPreview?: (url: string, title: string) => void;
  title?: string;
}> = ({
  src,
  alt,
  className = 'w-full h-44 object-cover rounded-xl bg-card border border-border',
  fallbackText = 'Foto belum diunggah atau tidak dapat dimuat',
  onPreview,
  title,
}) => {
  const [currentSrc, setCurrentSrc] = useState<string | null>(src ? resolveImgUrl(src) : null);
  const [hasError, setHasError] = useState(false);

  React.useEffect(() => {
    setCurrentSrc(src ? resolveImgUrl(src) : null);
    setHasError(false);
  }, [src]);

  if (!currentSrc || hasError) {
    return (
      <div className="w-full h-44 rounded-xl border border-dashed border-border bg-muted/30 flex flex-col items-center justify-center gap-2 text-muted-foreground p-4 text-center">
        <Camera className="w-7 h-7 text-muted-foreground/60" />
        <span className="text-xs font-medium text-muted-foreground">{fallbackText}</span>
      </div>
    );
  }

  return (
    <div
      onClick={() => onPreview && onPreview(currentSrc, title || alt)}
      className={`group relative overflow-hidden rounded-xl border border-border bg-card ${
        onPreview ? 'cursor-pointer hover:border-primary transition-colors' : ''
      }`}
    >
      <img
        src={currentSrc}
        alt={alt}
        className={`${className} transition-transform duration-200 ${
          onPreview ? 'group-hover:scale-105' : ''
        }`}
        onError={() => {
          setHasError(true);
        }}
      />
      {onPreview && (
        <>
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white">
            <ZoomIn className="w-6 h-6 drop-shadow" />
            <span className="text-[11px] font-semibold bg-black/60 px-2 py-0.5 rounded-full backdrop-blur-xs">
              Klik untuk Perbesar
            </span>
          </div>
          <span className="absolute bottom-1.5 right-1.5 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 opacity-80 group-hover:opacity-0 transition-opacity pointer-events-none">
            <ZoomIn className="w-3 h-3" /> Zoom
          </span>
        </>
      )}
    </div>
  );
};

export const ProvisioningDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isSuperadmin, can } = useAuth();

  const [activeTab, setActiveTab] = useState<string>('summary');
  const [showBastModal, setShowBastModal] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string } | null>(null);

  // Copied state
  const [copied, setCopied] = useState(false);
  const handleCopy = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Nomor provisi berhasil disalin');
    setTimeout(() => setCopied(false), 2000);
  };

  // Permission helpers
  const canManage = isSuperadmin || can('psb.manage');
  const canAssign = isSuperadmin || can('complaints.assign') || can('psb.manage');

  // Dialog action states
  const [isBfassModalOpen, setIsBfassModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [assignmentResult, setAssignmentResult] = useState<{
    type: 'round_robin' | 'manual';
    targetName: string;
    detailText: string;
  } | null>(null);

  // Assignment selection in BFASS modal
  const [assignmentMode, setAssignmentMode] = useState<'round_robin' | 'manual'>('round_robin');
  const [manualTarget, setManualTarget] = useState<'technician' | 'team'>('technician');
  const [selectedTechnicianId, setSelectedTechnicianId] = useState<string>('');
  const [selectedTeam, setSelectedTeam] = useState<string>('');

  // Reassignment modal states
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
  const [isUnifiedModalOpen, setIsUnifiedModalOpen] = useState(false);
  const [isReassigning, setIsReassigning] = useState(false);
  const [reassignMode, setReassignMode] = useState<'round_robin' | 'manual'>('round_robin');
  const [reassignTarget, setReassignTarget] = useState<'technician' | 'team'>('technician');
  const [reassignTechnicianId, setReassignTechnicianId] = useState<string>('');
  const [reassignTeam, setReassignTeam] = useState<string>('');

  // Readiness & Round-Robin assignment states
  const [isReadyTeamsModalOpen, setIsReadyTeamsModalOpen] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchSuccessData, setDispatchSuccessData] = useState<{
    taskNumber?: string;
    selectedTeamName: string;
    technicians: Array<{
      id: number;
      name: string;
      phone?: string | null;
    }>;
  } | null>(null);

  // Fetch available teams for readiness modal
  const { data: readyTeamsData = [], isLoading: isLoadingReadyTeams } = useQuery({
    queryKey: ['readyTeamsList'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/teams/available');
      return Array.isArray(res) ? res : (res?.data || []);
    },
    enabled: isReadyTeamsModalOpen,
  });

  // Manual Prov form
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm({
    defaultValues: {
      bfass_username: '',
      bfass_password: '',
      vlan: '',
      odp: '',
      onu_serial_number: '',
      notes: '',
    },
  });

  // Fetch provisioning detail
  const { data: provisioning, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['adminProvisionings', 'detail', id],
    queryFn: () => apiClient.get<any>(`/provisionings/${id}`),
    enabled: !!id,
  });

  const hasExistingCredentials = Boolean(
    provisioning?.bfass_username ||
    provisioning?.vlan ||
    provisioning?.onu_serial_number ||
    provisioning?.bfass_response?.manual_provisioning
  );

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return <Badge className="bg-amber-500/10 text-amber-600 border border-amber-300">Antrean Pending</Badge>;
      case 'success':
      case 'active':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border border-emerald-300">Aktif / Tersinkron</Badge>;
      case 'failed':
        return <Badge variant="destructive">Gagal Sinkron</Badge>;
      case 'suspended':
        return <Badge variant="secondary" className="bg-amber-100 text-amber-800 border-amber-200">Terisolir</Badge>;
      case 'terminated':
        return <Badge variant="destructive">Berhenti</Badge>;
      default:
        return <Badge variant="outline">{status || 'Draft'}</Badge>;
    }
  };

  const getBfassBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'success':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border border-emerald-300">BFASS Synced</Badge>;
      case 'failed':
        return <Badge variant="destructive">BFASS Error</Badge>;
      default:
        return <Badge variant="secondary" className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200">BFASS Pending</Badge>;
    }
  };

  const openBfassModal = () => {
    if (provisioning) {
      const storedProv = provisioning.bfass_response?.manual_provisioning || {};
      reset({
        bfass_username: storedProv.username || storedProv.pppoe_username || provisioning.bfass_username || '',
        bfass_password: storedProv.password || storedProv.pppoe_password || '',
        vlan: storedProv.vlan || provisioning.vlan || '',
        odp: storedProv.odp || provisioning.odp || '',
        onu_serial_number: storedProv.onu_serial_number || provisioning.onu_serial_number || '',
        notes: storedProv.notes || provisioning.notes || '',
      });
    }
    setAssignmentMode('round_robin');
    setManualTarget('technician');
    setSelectedTechnicianId('');
    setSelectedTeam('');
    setIsBfassModalOpen(true);
  };

  const onSubmit = async (formData: any) => {
    if (!id) return;
    setIsSubmitting(true);

    const payload: any = {
      bfass_username: formData.bfass_username,
      bfass_password: formData.bfass_password,
      vlan: formData.vlan,
      odp: formData.odp,
      onu_serial_number: formData.onu_serial_number,
      notes: formData.notes,
    };

    if (isSuperadmin) {
      payload.assignment_mode = assignmentMode;
      if (assignmentMode === 'manual') {
        if (manualTarget === 'technician') {
          if (!selectedTechnicianId) {
            toast.error('Silakan pilih teknisi lapangan.');
            setIsSubmitting(false);
            return;
          }
          payload.technician_id = Number(selectedTechnicianId);
        } else {
          if (!selectedTeam) {
            toast.error('Silakan pilih tim teknisi.');
            setIsSubmitting(false);
            return;
          }
          payload.team = selectedTeam;
        }
      }
    } else {
      payload.assignment_mode = 'round_robin';
    }

    try {
      await apiClient.put<any>(`/provisionings/${id}/bfass-credentials`, payload);
      setIsBfassModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['adminProvisionings'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });

      const { data: updatedProvisioning } = await refetch();
      const primaryTask = updatedProvisioning?.tasks?.[0];
      const teamData = primaryTask?.assigned_team;
      const techUser = primaryTask?.assignments?.[0]?.user;

      if (teamData || techUser) {
        setAssignmentResult({
          type: payload.assignment_mode,
          targetName: techUser?.name
            ? `${techUser.name} (${teamData?.name || teamData || 'Tim Lapangan'})`
            : teamData?.name || teamData || 'Tim Teknisi',
          detailText:
            payload.assignment_mode === 'manual'
              ? 'Tugas pemasangan baru (PSB) berhasil dialokasikan secara langsung oleh Superadmin.'
              : 'Seluruh teknisi pada tim tersebut telah menerima penugasan otomatis.',
        });
      } else {
        toast.success('Kredensial BFASS berhasil diperbarui dan tugas teknisi terpicu.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422 && err.errors) {
          Object.entries(err.errors).forEach(([field, messages]) => {
            if (Array.isArray(messages) && messages.length > 0) {
              setError(field as any, { type: 'manual', message: messages[0] });
            }
          });
        } else {
          toast.error(err.getFirstError() || 'Gagal memperbarui kredensial BFASS');
        }
      } else {
        toast.error('Terjadi kesalahan koneksi saat memproses data.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReassign = async () => {
    const primaryTask = provisioning?.tasks?.[0];
    if (!primaryTask?.id) {
      toast.error('Tugas teknisi belum diterbitkan untuk provisi ini.');
      return;
    }

    const payload: any = {
      assignment_mode: reassignMode,
    };

    if (reassignMode === 'manual') {
      if (reassignTarget === 'technician') {
        if (!reassignTechnicianId) {
          toast.error('Silakan tentukan teknisi tujuan.');
          return;
        }
        payload.technician_id = Number(reassignTechnicianId);
      } else {
        if (!reassignTeam) {
          toast.error('Silakan tentukan nama tim tujuan.');
          return;
        }
        payload.team = reassignTeam;
      }
    }

    try {
      setIsReassigning(true);
      await apiClient.patch<any>(`/work-orders/${primaryTask.id}/reassign`, payload);
      toast.success('Tugas teknisi berhasil dialihkan / ditugaskan ulang.');
      setIsReassignModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['adminProvisionings'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      await refetch();
    } catch (err: any) {
      if (err instanceof ApiError) {
        toast.error(err.getFirstError() || 'Gagal mengalihkan tugas');
      } else {
        toast.error('Terjadi kendala saat memproses penugasan ulang.');
      }
    } finally {
      setIsReassigning(false);
    }
  };

  const handleDispatchRoundRobin = async () => {
    if (!id) return;
    try {
      setIsDispatching(true);
      const res = await apiClient.post<any>(`/provisionings/${id}/assign-task`);
      if (res?.data?.assigned) {
        toast.success(res.message || 'Tim teknisi berhasil ditugaskan melalui giliran round-robin.');
        setIsReadyTeamsModalOpen(false);
        setDispatchSuccessData({
          taskNumber: res.data.task_number,
          selectedTeamName: res.data.selected_team_name,
          technicians: res.data.technicians || [],
        });
        queryClient.invalidateQueries({ queryKey: ['adminProvisionings'] });
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        await refetch();
      } else {
        toast.warning(res?.message || 'Belum ada tim teknisi yang siap (belum ada yang absen masuk hari ini).');
      }
    } catch (err: any) {
      if (err instanceof ApiError) {
        toast.error(err.getFirstError() || 'Gagal menugaskan tim teknisi');
      } else {
        toast.error('Terjadi kesalahan saat memproses penugasan round robin.');
      }
    } finally {
      setIsDispatching(false);
    }
  };

  const openWhatsAppModalForCurrentTeam = async () => {
    const primaryTask = provisioning?.tasks?.[0];
    const rawTeam = primaryTask?.assigned_team?.name || primaryTask?.assigned_team;
    let technicians = primaryTask?.technicians || [];

    if ((!technicians || technicians.length === 0) && rawTeam) {
      try {
        const res = await apiClient.get<any>('/teams/available');
        const list = Array.isArray(res) ? res : (res?.data || []);
        const found = list.find((t: any) => t.name === rawTeam || t.team === rawTeam);
        if (found?.technicians) {
          technicians = found.technicians;
        }
      } catch (e) {
        // ignore fallback
      }
    }

    setDispatchSuccessData({
      taskNumber: primaryTask?.task_number,
      selectedTeamName: typeof rawTeam === 'string' ? rawTeam : rawTeam?.name || 'Tim Teknisi',
      technicians: technicians,
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat detail provisi jaringan & BFASS...</p>
      </div>
    );
  }

  if (isError || !provisioning) {
    if (error instanceof ApiError && error.status === 403) {
      return <Navigate to="/403" replace />;
    }
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Gagal Memuat Detail</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          {error instanceof Error ? error.message : 'Nomor provisioning tidak ditemukan atau Anda tidak memiliki akses.'}
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate('/psb')}>
          Kembali ke Menu PSB
        </Button>
      </div>
    );
  }

  const storedProv = provisioning.bfass_response?.manual_provisioning || {};
  const displayUsername = storedProv.username || storedProv.pppoe_username || provisioning.bfass_username || '-';
  const displayVlan = storedProv.vlan || provisioning.vlan || '-';
  const displayOdp = storedProv.odp || provisioning.odp || '-';
  const displayOnu = storedProv.onu_serial_number || provisioning.onu_serial_number || '-';

  const provNumber = provisioning.provisioning_number || `PRV-#${provisioning.id}`;
  const primaryTask = provisioning.tasks?.[0];
  const assignedTeamName = primaryTask?.assigned_team?.name || primaryTask?.assigned_team || provisioning.assigned_team;

  const getWhatsAppUrl = (phone: string, techName?: string) => {
    const cleanPhone = String(phone || '').replace(/[^0-9]/g, '').replace(/^0/, '62');
    const customerLabel = provisioning.submission?.customer_name || provisioning.submission?.customer?.name || 'Pelanggan PSB';
    const text = encodeURIComponent(
      `Halo ${techName || 'Tim Teknisi'}, mohon tindak lanjut Work Order PSB ${provNumber} untuk pelanggan ${customerLabel}.`
    );
    return `https://wa.me/${cleanPhone}?text=${text}`;
  };

  const timelineEvents: Array<{
    title: string;
    detail: string;
    actor?: string;
    timestamp?: string | null;
    status: 'completed' | 'in_progress' | 'pending';
  }> = [
    {
      title: 'Pengajuan & Validasi PSB',
      detail: `Pengajuan PSB ${provisioning.submission?.submission_number || ''} tervalidasi dan masuk antrean provisi jaringan.`,
      actor: provisioning.submission?.validator?.name || provisioning.submission?.user?.name || 'Admin/CS',
      timestamp: provisioning.submission?.validated_at || provisioning.created_at,
      status: 'completed',
    },
    {
      title: 'Konfigurasi BRAS / PPPoE',
      detail: hasExistingCredentials
        ? `Kredensial PPPoE (${displayUsername}) tersimpan untuk ODP ${displayOdp}.`
        : 'Menunggu pengisian parameter BRAS/PPPoE oleh Admin/NOC.',
      timestamp: provisioning.updated_at,
      status: hasExistingCredentials ? 'completed' : 'in_progress',
    },
    {
      title: 'Penugasan & Instalasi Teknisi',
      detail: assignedTeamName
        ? `Work Order ${primaryTask?.task_number || ''} ditugaskan ke ${assignedTeamName} (Status: ${primaryTask?.status || 'assigned'}).`
        : 'Menunggu penugasan tim teknisi.',
      timestamp: primaryTask?.assigned_at || primaryTask?.created_at,
      status:
        primaryTask?.status === 'completed' || primaryTask?.status === 'resolved'
          ? 'completed'
          : primaryTask
          ? 'in_progress'
          : 'pending',
    },
    {
      title: 'Penyelesaian & Aktivasi Pelanggan',
      detail:
        provisioning.status === 'success' || primaryTask?.status === 'completed'
          ? 'Instalasi dan BAST selesai diverifikasi.'
          : 'Menunggu penyelesaian 2-Step Finishing & verifikasi QA/Admin.',
      timestamp: primaryTask?.completed_at || primaryTask?.reviewed_at,
      status:
        provisioning.status === 'success' || primaryTask?.status === 'completed'
          ? 'completed'
          : 'pending',
    },
  ];

  // Tabs for DetailLayout
  const tabs: DetailTab[] = [
    {
      id: 'summary',
      label: 'Ringkasan',
      icon: Info,
    },
    {
      id: 'bfass',
      label: 'Provisi & BFASS',
      icon: Server,
    },
    {
      id: 'assignment',
      label: 'Penugasan Lapangan',
      icon: Users,
    },
    {
      id: 'evidence',
      label: 'Bukti & Validasi',
      icon: Camera,
    },
    {
      id: 'history',
      label: 'Riwayat Log',
      icon: History,
    },
  ];

  // 1. Header Component
  const headerContent = (
    <div className="space-y-4">
      {/* Breadcrumbs */}
      <nav className="flex items-center space-x-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <button
          type="button"
          onClick={() => navigate('/psb')}
          className="hover:text-foreground transition-colors hover:underline"
        >
          Pemasangan (PSB)
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
        <span className="font-medium text-foreground font-mono">{provNumber}</span>
      </nav>

      {/* Main Header Box */}
      <div className="p-5 rounded-2xl border border-border bg-card/95 text-card-foreground shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
            <Server className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold font-mono tracking-tight text-foreground flex items-center gap-1.5">
                {provNumber}
                <button
                  type="button"
                  onClick={() => handleCopy(provNumber)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded transition-colors"
                  title="Salin nomor provisi"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </h1>

              {getStatusBadge(provisioning.status)}
              {getBfassBadge(provisioning.bfass_status)}
            </div>

            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-muted-foreground" />
                Pelanggan:{' '}
                <strong className="text-foreground font-semibold">
                  {provisioning.submission?.customer_name || provisioning.submission?.customer?.name || '-'}
                </strong>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                ODP: <span className="font-mono text-foreground font-semibold">{displayOdp}</span>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                Dibuat {formatDate(provisioning.created_at)}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons in Header */}
        <div className="flex items-center flex-wrap gap-2 shrink-0 self-start md:self-center">
          {primaryTask?.id && (
            <Button
              size="sm"
              onClick={() => setIsUnifiedModalOpen(true)}
              className="text-xs h-8 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-xs"
            >
              <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
              Tinjau BAST &amp; Approval
            </Button>
          )}
          {primaryTask?.id && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/work-orders/${primaryTask.id}`)}
              className="text-xs h-8 text-primary border-primary/30 hover:bg-primary/10 font-semibold"
            >
              <Users className="w-3.5 h-3.5 mr-1.5" />
              Progress Work Order
            </Button>
          )}

          {canManage && (
            <Button
              size="sm"
              variant="outline"
              onClick={openBfassModal}
              className="text-xs h-8 border-border hover:bg-muted text-foreground font-semibold shadow-xs"
            >
              <Server className="w-3.5 h-3.5 mr-1.5 text-primary" />
              {hasExistingCredentials ? 'Ubah Kredensial' : 'Input Kredensial'}
            </Button>
          )}

          {primaryTask?.customer_signature_url && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowBastModal(true)}
              className="text-xs h-8 border-emerald-300 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 font-semibold"
            >
              <FileCheck className="w-3.5 h-3.5 mr-1.5" />
              Cetak BAST
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  // 2. Action Banner
  const summaryCardsContent = (
    <div className="p-4 rounded-2xl border border-border bg-card/60 shadow-xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Status Penugasan PSB:
        </span>
        {assignedTeamName ? (
          <span className="inline-flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 rounded-lg text-xs font-bold border border-indigo-200">
            <Users className="w-3.5 h-3.5 text-indigo-500" />
            {assignedTeamName}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg font-medium border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-500" /> Belum Ditugaskan ke Tim
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {assignedTeamName && (
          <Button
            variant="outline"
            size="sm"
            onClick={openWhatsAppModalForCurrentTeam}
            className="text-emerald-700 dark:text-emerald-400 border-emerald-300 hover:bg-emerald-50 text-xs h-8 font-semibold"
          >
            <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
            Hubungi Teknisi (WA)
          </Button>
        )}

        {canAssign && (!assignedTeamName || primaryTask?.status === 'unassigned') && (
          <Button
            size="sm"
            onClick={() => setIsReadyTeamsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 font-semibold shadow-xs"
          >
            <UserCheck className="w-3.5 h-3.5 mr-1.5" />
            Tugaskan Tim Sekarang
          </Button>
        )}

        {canAssign &&
          assignedTeamName &&
          isSuperadmin &&
          (!primaryTask ||
            (['pending', 'unassigned', 'assigned'].includes(String(primaryTask.status || '').toLowerCase()) &&
              !(primaryTask as any).departed_at &&
              !(primaryTask as any).arrived_at &&
              !(primaryTask as any).started_at)) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsReassignModalOpen(true)}
            className="text-xs h-8 font-semibold border-border"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Alihkan Tim (Reassign)
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      <DetailLayout
        header={headerContent}
        summaryCards={summaryCardsContent}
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
              {/* Card 1: Data Pelanggan & Alamat */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Identitas Pelanggan</h3>
                  </div>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-muted/50 border-border">
                    ID #{provisioning.submission?.customer?.id || '-'}
                  </Badge>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Nama Lengkap</span>
                    <p className="text-sm font-bold text-foreground">
                      {provisioning.submission?.customer_name || provisioning.submission?.customer?.name || '-'}
                    </p>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Nomor Telepon / WhatsApp</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-foreground text-sm flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        {provisioning.submission?.phone || '-'}
                      </span>
                      {provisioning.submission?.phone && (
                        <a
                          href={`https://wa.me/${provisioning.submission.phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 underline"
                        >
                          Chat WA &rarr;
                        </a>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Alamat Pemasangan</span>
                    <p className="text-foreground leading-relaxed font-medium">
                      {provisioning.submission?.address || provisioning.address || '-'}
                    </p>
                  </div>

                  {provisioning.submission?.latitude && provisioning.submission?.longitude && (
                    <div className="pt-1">
                      <a
                        href={`https://www.google.com/maps?q=${provisioning.submission.latitude},${provisioning.submission.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-primary hover:underline text-[11px] font-medium bg-primary/10 px-2.5 py-1 rounded-md border border-primary/20"
                      >
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          Lihat di Google Maps ({provisioning.submission.latitude}, {provisioning.submission.longitude})
                        </span>
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Paket & Parameter Layanan */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Paket & Parameter Jaringan</h3>
                  </div>
                  <Badge variant="secondary" className="text-[10px] font-semibold">
                    FTTH Service
                  </Badge>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Paket Langganan</span>
                    <p className="text-sm font-bold text-foreground">
                      {provisioning.submission?.package?.name || provisioning.package_name || 'Paket Standar'}
                    </p>
                    {provisioning.submission?.package?.speed_mbps && (
                      <span className="text-muted-foreground text-[11px] block mt-0.5 font-medium">
                        Kecepatan: {provisioning.submission.package.speed_mbps} Mbps
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">ODP Target</span>
                      <p className="font-mono font-bold text-foreground">{displayOdp}</p>
                    </div>

                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">VLAN ID</span>
                      <p className="font-mono font-bold text-foreground">{displayVlan}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">PPPoE Username</span>
                      <p className="font-mono font-bold text-primary">{displayUsername}</p>
                    </div>

                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Nomor Serial ONU</span>
                      <p className="font-mono font-bold text-foreground">{displayOnu}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Peta Lokasi Calon Pelanggan */}
            {provisioning.submission?.latitude && provisioning.submission?.longitude && (
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-rose-500" />
                    <h3 className="text-sm font-bold text-foreground">Peta Lokasi Pemasangan PSB</h3>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    {provisioning.submission.latitude}, {provisioning.submission.longitude}
                  </span>
                </div>
                <div className="h-64 rounded-xl overflow-hidden border border-border">
                  <CustomerMap
                    lat={Number(provisioning.submission.latitude)}
                    lng={Number(provisioning.submission.longitude)}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: PROVISI & BFASS */}
        {/* ========================================================= */}
        {activeTab === 'bfass' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card Kredensial NAS Router */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Kredensial Profil NAS & PPPoE</h3>
                  </div>
                  {getBfassBadge(provisioning.bfass_status)}
                </div>

                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-muted/40 border border-border space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">PPPoE Username:</span>
                      <span className="font-mono font-bold text-foreground">{displayUsername}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">VLAN ID:</span>
                      <span className="font-mono font-bold text-foreground">{displayVlan}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">ODP:</span>
                      <span className="font-mono font-bold text-foreground">{displayOdp}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">ONU Serial Number:</span>
                      <span className="font-mono font-bold text-foreground">{displayOnu}</span>
                    </div>
                  </div>

                  {canManage && (
                    <Button
                      size="sm"
                      onClick={openBfassModal}
                      className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs"
                    >
                      <Server className="w-3.5 h-3.5 mr-1.5" />
                      Ubah / Perbarui Kredensial BFASS
                    </Button>
                  )}
                </div>
              </div>

              {/* Card Respon & Log Sinkronisasi BFASS */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Respon Sinkronisasi BFASS</h3>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-mono">
                    API Response
                  </Badge>
                </div>

                <div className="space-y-2 text-xs">
                  <pre className="p-3.5 rounded-xl bg-muted/40 border border-border text-foreground font-mono text-[11px] overflow-x-auto max-h-60 leading-relaxed">
                    {provisioning.bfass_response
                      ? JSON.stringify(provisioning.bfass_response, null, 2)
                      : 'Belum ada log sinkronisasi dari server BFASS.'}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: PENUGASAN LAPANGAN */}
        {/* ========================================================= */}
        {activeTab === 'assignment' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card Status Tim Ditugaskan */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Status Tim Lapangan</h3>
                  </div>
                  {assignedTeamName ? (
                    <Badge variant="outline" className="text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-emerald-200">
                      Telah Ditugaskan
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-[10px] font-bold text-amber-700">
                      Belum Ditugaskan
                    </Badge>
                  )}
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Tim yang Bertugas</span>
                    <div className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 font-bold text-sm">
                      <Users className="w-4 h-4 text-indigo-500" />
                      <span>{assignedTeamName || 'Belum Ada Tim'}</span>
                    </div>
                  </div>

                  {primaryTask && (
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div>
                        <span className="text-muted-foreground text-[11px] block mb-0.5">Nomor Work Order</span>
                        <p className="font-mono font-bold text-foreground">{primaryTask.task_number || '-'}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-[11px] block mb-0.5">Status Pengerjaan</span>
                        <p className="font-semibold text-foreground">
                          {primaryTask.lifecycle_label ||
                            (STATUS_LABELS.ticket as Record<string, string>)[String(primaryTask.status || '').toLowerCase()] ||
                            primaryTask.status ||
                            '-'}
                        </p>
                      </div>
                    </div>
                  )}

                  {canAssign && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => setIsReadyTeamsModalOpen(true)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs"
                      >
                        <UserCheck className="w-3.5 h-3.5 mr-1.5" />
                        {assignedTeamName ? 'Tugaskan Ulang (Round Robin)' : 'Tugaskan Tim Sekarang'}
                      </Button>
                      {assignedTeamName && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={openWhatsAppModalForCurrentTeam}
                          className="text-xs font-semibold text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                        >
                          <MessageSquare className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                          Chat WhatsApp Tim
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Card Personil Anggota Tim */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Personil Teknisi di Tim</h3>
                  </div>
                  <Badge variant="secondary" className="text-[11px] font-semibold">
                    {primaryTask?.technicians?.length || 0} Anggota
                  </Badge>
                </div>

                {!primaryTask?.technicians || primaryTask.technicians.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    Belum ada data teknisi yang tercatat pada tim ini.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {primaryTask.technicians.map((t: any) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                            {t.name?.substring(0, 2).toUpperCase() || 'TK'}
                          </div>
                          <div>
                            <p className="font-bold text-foreground">{t.name}</p>
                            {t.phone && (
                              <p className="text-[11px] text-muted-foreground font-mono flex items-center gap-1 mt-0.5">
                                <Phone className="w-3 h-3" /> {t.phone}
                              </p>
                            )}
                          </div>
                        </div>

                        {t.phone && (
                          <a
                            href={`https://wa.me/${t.phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`}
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
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: BUKTI & VALIDASI */}
        {/* ========================================================= */}
        {activeTab === 'evidence' && (
          <div className="space-y-6">
            <div className="p-5 rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/30 dark:bg-sky-950/20 shadow-xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-sky-200 dark:border-sky-900">
                <div className="flex items-center gap-2.5">
                  <FileCheck className="w-5 h-5 text-sky-600" />
                  <div>
                    <h3 className="text-sm font-bold text-sky-950 dark:text-sky-200">
                      Dokumentasi Hasil Instalasi (BAST)
                    </h3>
                    <p className="text-xs text-sky-700 dark:text-sky-400">
                      Foto bukti pemasangan modem ONT, redaman optik OPM, dan tanda tangan digital pelanggan.
                    </p>
                  </div>
                </div>
                {primaryTask?.customer_signature_url && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowBastModal(true)}
                    className="text-xs h-8 font-semibold bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                  >
                    <FileCheck className="w-3.5 h-3.5 mr-1.5" />
                    Buka Dokumen BAST
                  </Button>
                )}
              </div>

              {primaryTask?.photos?.before || primaryTask?.photos?.after || primaryTask?.customer_signature_url ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Foto Sebelum (Before)</span>
                    <SmartImage
                      src={primaryTask.photos?.before}
                      alt="Sebelum"
                      title="Foto Sebelum Instalasi"
                      onPreview={(url, title) => setPreviewPhoto({ url, title })}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Foto Sesudah (After)</span>
                    <SmartImage
                      src={primaryTask.photos?.after}
                      alt="Sesudah"
                      title="Foto Sesudah Instalasi"
                      onPreview={(url, title) => setPreviewPhoto({ url, title })}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Tanda Tangan Pelanggan</span>
                    {primaryTask.customer_signature_url ? (
                      <div
                        onClick={() =>
                          setPreviewPhoto({
                            url: resolveImgUrl(primaryTask.customer_signature_url)!,
                            title: 'Tanda Tangan Digital Pelanggan (BAST)',
                          })
                        }
                        className="h-44 rounded-xl border border-border bg-card p-3 flex items-center justify-center cursor-pointer hover:border-primary transition-all overflow-hidden"
                      >
                        <img
                          src={resolveImgUrl(primaryTask.customer_signature_url)}
                          alt="Signature"
                          className="max-h-36 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="h-44 rounded-xl border border-dashed border-border bg-muted/30 flex items-center justify-center text-xs text-muted-foreground">
                        Belum ada tanda tangan
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  Teknisi belum mengunggah foto bukti atau tanda tangan digital pelanggan.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: RIWAYAT LOG */}
        {/* ========================================================= */}
        {activeTab === 'history' && (
          <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <History className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">Lini Masa Tahapan Siklus PSB</h3>
            </div>

            <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
              {timelineEvents.map((event, idx) => {
                const isCompleted = event.status === 'completed';
                const isInProgress = event.status === 'in_progress';

                return (
                  <div key={idx} className="relative pl-4 group">
                    <div
                      className={`absolute -left-4 top-1 w-2.5 h-2.5 rounded-full border-2 border-card ${
                        isCompleted
                          ? 'bg-emerald-500'
                          : isInProgress
                          ? 'bg-primary animate-pulse'
                          : 'bg-muted-foreground/40'
                      }`}
                    />
                    <div className="bg-muted/30 border border-border rounded-xl p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-foreground">{event.title}</span>
                        {event.timestamp && (
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {formatDate(event.timestamp)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground font-medium leading-relaxed">
                        {event.detail}
                      </p>
                      {event.actor && (
                        <span className="text-[10px] text-muted-foreground/80 block mt-1">
                          Aktor: {event.actor}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DetailLayout>

      {/* Modal: BFASS Credentials Form */}
      <Dialog open={isBfassModalOpen} onOpenChange={setIsBfassModalOpen}>
        <DialogContent className="max-w-lg p-6 rounded-2xl bg-card text-card-foreground border border-border shadow-2xl">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                <Server className="w-5 h-5 text-primary" />
                {hasExistingCredentials ? 'Ubah Kredensial BFASS & Jaringan' : 'Konfigurasi Kredensial BFASS & Provisi'}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {hasExistingCredentials
                  ? 'Perbarui parameter NAS router atau PPPoE jika terdapat penyesuaian teknis jaringan.'
                  : 'Masukkan parameter NAS router dan PPPoE untuk memicu penugasan teknisi otomatis.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-1">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">PPPoE Username</Label>
                <Input
                  {...register('bfass_username', { required: 'Username PPPoE wajib diisi' })}
                  placeholder="username@fibermedia.net"
                  className="text-xs rounded-xl"
                />
                {errors.bfass_username && (
                  <p className="text-rose-500 text-[11px]">{errors.bfass_username.message as string}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">PPPoE Password</Label>
                <Input
                  {...register('bfass_password', { required: 'Password wajib diisi' })}
                  type="password"
                  placeholder="••••••••"
                  className="text-xs rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">VLAN ID</Label>
                  <Input {...register('vlan')} placeholder="Contoh: 100" className="text-xs rounded-xl" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">ODP</Label>
                  <Input {...register('odp')} placeholder="Contoh: ODP-KPN-01" className="text-xs rounded-xl" />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">ONU Serial Number (Opsional)</Label>
                <Input {...register('onu_serial_number')} placeholder="ZTEG... / HWTC..." className="text-xs rounded-xl" />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsBfassModalOpen(false)}>
                Batal
              </Button>
              <Button type="submit" size="sm" disabled={isSubmitting} className="bg-primary text-primary-foreground font-semibold">
                {isSubmitting ? 'Menyimpan...' : (hasExistingCredentials ? 'Perbarui Kredensial' : 'Simpan Kredensial')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Dispatch Ready Teams (Round Robin) */}
      <Dialog open={isReadyTeamsModalOpen} onOpenChange={setIsReadyTeamsModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card text-card-foreground border border-border shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-foreground">
              <UserCheck className="w-5 h-5 text-primary" />
              Penugasan Tim Teknisi (Round Robin)
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Sistem akan memilih tim teknisi yang telah absen masuk hari ini secara bergiliran.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
              <span className="font-semibold text-foreground block">Tim yang Siap Absen Hari Ini:</span>
              {isLoadingReadyTeams ? (
                <p className="text-muted-foreground">Memeriksa kesiapan tim...</p>
              ) : readyTeamsData.length === 0 ? (
                <p className="text-amber-600 font-medium">
                  Belum ada tim yang absen masuk hari ini.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {readyTeamsData.map((t: any) => (
                    <div key={t.id} className="flex justify-between items-center text-xs p-2 rounded-lg bg-card border border-border">
                      <span className="font-bold text-foreground">{t.name}</span>
                      <span className="text-[11px] text-muted-foreground">{t.member_count || t.technicians?.length || 0} Teknisi</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsReadyTeamsModalOpen(false)}>
              Batal
            </Button>
            <Button
              size="sm"
              onClick={handleDispatchRoundRobin}
              disabled={isDispatching}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              {isDispatching ? 'Menugaskan...' : 'Tugaskan Giliran Berikutnya'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: WhatsApp Dispatch Success Notification */}
      {dispatchSuccessData && (
        <Dialog open={!!dispatchSuccessData} onOpenChange={() => setDispatchSuccessData(null)}>
          <DialogContent className="max-w-md p-6 rounded-2xl bg-card text-card-foreground border border-border shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Tim Berhasil Ditugaskan!
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Work order telah diserahkan kepada <strong>{dispatchSuccessData.selectedTeamName}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <span className="text-muted-foreground font-semibold block">Kirim Notifikasi via WhatsApp:</span>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {dispatchSuccessData.technicians.map((tech) => (
                  <div key={tech.id} className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-muted/30">
                    <div>
                      <p className="font-bold text-foreground">{tech.name}</p>
                      <p className="text-[11px] text-muted-foreground font-mono">{tech.phone || 'Tanpa no. telepon'}</p>
                    </div>
                    {tech.phone && (
                      <a
                        href={getWhatsAppUrl(tech.phone, tech.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-lg border border-emerald-200"
                      >
                        Kirim WA &rarr;
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter className="pt-2 border-t border-border">
              <Button size="sm" onClick={() => setDispatchSuccessData(null)} className="w-full">
                Selesai
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Printable BAST Modal */}
      {showBastModal && (
        <PrintableBastModal
          open={showBastModal}
          onOpenChange={setShowBastModal}
          provisioning={provisioning}
        />
      )}

      {/* Enlarged Photo Preview Modal */}
      {previewPhoto && (
        <ImagePreviewModal
          isOpen={!!previewPhoto}
          onClose={() => setPreviewPhoto(null)}
          imageUrl={previewPhoto.url}
          title={previewPhoto.title}
        />
      )}

      {/* Modal Tinjauan Bukti & Approval BAST PSB */}
      {isUnifiedModalOpen && primaryTask?.id && (
        <AdminEvidenceReviewModal
          open={isUnifiedModalOpen}
          onOpenChange={(open) => {
            setIsUnifiedModalOpen(open);
            if (!open) refetch();
          }}
          ticketType="psb"
          ticketId={primaryTask.id}
          onAfterSolve={() => refetch()}
        />
      )}
    </div>
  );
};

export default ProvisioningDetail;
