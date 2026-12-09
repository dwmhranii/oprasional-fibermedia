import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../lib/api';
import { formatDate } from '../../lib/formatters';
import { resolveImgUrl } from '../../lib/printBastHelper';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  Users,
  CheckCircle,
  Navigation,
  Camera,
  PenTool,
  XCircle,
  FileCheck,
  FileText,
  User,
  ZoomIn,
  Copy,
  Check,
  ChevronRight,
  Phone,
  Info,
  History,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { CustomerMap } from '../maps/CustomerMap';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { DetailLayout, DetailTab } from '../../../../shared/ui/DetailLayout';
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

export const TaskDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, isSuperadmin } = useAuth();

  const [activeTab, setActiveTab] = useState<string>('summary');
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string } | null>(null);

  // Copied state
  const [copied, setCopied] = useState(false);
  const handleCopy = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Nomor Work Order berhasil disalin');
    setTimeout(() => setCopied(false), 2000);
  };

  // Permissions
  const canAssign = isSuperadmin || can('complaints.assign') || can('psb.manage');
  const canReview = isSuperadmin || can('complaints.review') || can('workorders.view');

  // Use the shared task endpoint with fallback across /work-orders/:id and /tasks/:id
  const { data: task, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'task', id],
    queryFn: async () => {
      try {
        const res = await apiClient.get<any>(`/work-orders/${id}`);
        return res?.data ?? res;
      } catch (err) {
        const res = await apiClient.get<any>(`/tasks/${id}`);
        return res?.data ?? res;
      }
    },
    enabled: !!id,
  });

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'assigned':
      case 'ditugaskan':
        return <Badge className="bg-blue-500/10 text-blue-600 border border-blue-300">Ditugaskan</Badge>;
      case 'on_the_way':
      case 'dalam_perjalanan':
        return <Badge className="bg-purple-500/10 text-purple-600 border border-purple-300">Dalam Perjalanan</Badge>;
      case 'in_progress':
      case 'dikerjakan':
        return <Badge className="bg-amber-500/10 text-amber-600 border border-amber-300">Dikerjakan</Badge>;
      case 'phase_1_submitted':
        return <Badge className="bg-sky-500/10 text-sky-600 border border-sky-300">Tahap 1 Selesai</Badge>;
      case 'phase_2_complete':
      case 'submitted':
        return <Badge className="bg-indigo-500/10 text-indigo-600 border border-indigo-300">Laporan Siap Diperiksa</Badge>;
      case 'completed':
      case 'approved':
      case 'selesai':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border border-emerald-300">Selesai (Disetujui)</Badge>;
      case 'failed':
      case 'rejected':
      case 'returned':
        return <Badge variant="destructive">Dikembalikan / Ditolak</Badge>;
      default:
        return <Badge variant="outline">{status || 'Draft'}</Badge>;
    }
  };

  const handleApprove = async () => {
    if (!selectedAssignment) return;
    if (selectedAssignment.status !== 'phase_2_complete' && selectedAssignment.status !== 'submitted') {
      toast.warning('Tugas belum dapat disetujui.', {
        description: 'Teknisi harus menyelesaikan dan mengirimkan laporan Tahap 2 terlebih dahulu dari aplikasi teknisi.',
      });
      return;
    }
    setIsApproving(true);
    try {
      await apiClient.put(`/task-assignments/${selectedAssignment.id}/approve`, {
        status: 'approved',
      });
      toast.success('Bukti tugas teknisi berhasil disetujui.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'task', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setSelectedAssignment(null);
      refetch();
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.getFirstError() || 'Gagal menyetujui tugas.');
      } else {
        toast.error('Terjadi kesalahan sistem.');
      }
    } finally {
      setIsApproving(false);
    }
  };

  const handleReject = async () => {
    if (!selectedAssignment || !rejectReason.trim()) {
      toast.error('Alasan penolakan harus diisi.');
      return;
    }
    setIsRejecting(true);
    try {
      await apiClient.put(`/task-assignments/${selectedAssignment.id}/return`, {
        notes: rejectReason.trim(),
      });
      toast.success('Tugas teknisi berhasil ditolak dan dikembalikan.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'task', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setSelectedAssignment(null);
      setRejectReason('');
      refetch();
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.getFirstError() || 'Gagal menolak tugas.');
      } else {
        toast.error('Terjadi kesalahan sistem.');
      }
    } finally {
      setIsRejecting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat detail Work Order...</p>
      </div>
    );
  }

  if (isError || !task) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center bg-card rounded-2xl border border-border mt-6">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Gagal Memuat Data</h3>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          {error instanceof Error ? error.message : 'Work Order tidak ditemukan atau telah dihapus.'}
        </p>
        <Button onClick={() => navigate('/work-orders')} variant="outline" size="sm">
          Kembali ke Daftar
        </Button>
      </div>
    );
  }

  const assignments = task.all_assignments || [];
  const teamName = typeof task.assigned_team === 'object' ? task.assigned_team?.name : task.assigned_team;

  // Compute Rich Progress
  const total = assignments.length;
  const approvedCount = assignments.filter((a: any) => a.status === 'approved').length;
  const submittedCount = assignments.filter((a: any) => a.status === 'phase_2_complete').length;
  const returnedCount = assignments.filter((a: any) => a.status === 'returned').length;
  const assignedCount = assignments.filter((a: any) => a.status === 'assigned').length;
  const progressPercentage = total === 0 ? 0 : Math.round((approvedCount / total) * 100);

  // Compute Timeline with returned & phase 1 events
  const timelineEvents: {
    id: string;
    time: string;
    description: string;
    type: 'info' | 'approved' | 'returned';
    notes?: string;
    timeRaw: Date;
  }[] = [];

  if (task.created_at) {
    timelineEvents.push({
      id: 'task-created',
      time: formatDate(task.created_at),
      description: 'Work Order Diterbitkan & Ditugaskan',
      type: 'info',
      timeRaw: new Date(task.created_at),
    });
  }

  if (
    task.photos?.before ||
    task.photos?.after ||
    task.customer_signature_url ||
    task.status === 'phase_1_submitted' ||
    task.shared_verification?.completed
  ) {
    const timeStr = task.updated_at || task.created_at;
    timelineEvents.push({
      id: 'phase1-submitted',
      time: formatDate(timeStr),
      description: 'Tahap 1 Selesai (Verifikasi Bersama Tim)',
      type: 'info',
      timeRaw: new Date(timeStr),
    });
  }

  assignments.forEach((assignment: any) => {
    const techName = assignment.user?.name || `Teknisi ${assignment.user_id}`;
    if (assignment.started_at) {
      const timeStr = assignment.started_at ? assignment.started_at : assignment.updated_at;
      timelineEvents.push({
        id: `start-${assignment.id}`,
        time: formatDate(timeStr),
        description: `${techName} Mulai Pengerjaan (Dalam Perjalanan / Lokasi)`,
        type: 'info',
        timeRaw: new Date(timeStr),
      });
    }
    if (assignment.submitted_at || assignment.status === 'phase_2_complete' || assignment.status === 'submitted') {
      const timeStr = assignment.submitted_at ? assignment.submitted_at : assignment.updated_at;
      timelineEvents.push({
        id: `submit-${assignment.id}`,
        time: formatDate(timeStr),
        description: `${techName} Mengirimkan Laporan (Tahap 2: Absensi & Bukti)`,
        type: 'info',
        timeRaw: new Date(timeStr),
      });
    }
    if (assignment.status === 'returned' || assignment.notes) {
      const timeStr = assignment.updated_at || assignment.returned_at || assignment.created_at;
      const notes = assignment.notes || assignment.rejection_notes || assignment.evidence?.notes;
      timelineEvents.push({
        id: `return-${assignment.id}`,
        time: formatDate(timeStr),
        description: `Admin Mengembalikan Tugas (${techName})`,
        type: 'returned',
        notes,
        timeRaw: new Date(timeStr),
      });
    }
    if (assignment.approved_at || assignment.status === 'approved') {
      const timeStr = assignment.approved_at ? assignment.approved_at : assignment.updated_at;
      timelineEvents.push({
        id: `approve-${assignment.id}`,
        time: formatDate(timeStr),
        description: `Admin Menyetujui Laporan (${techName})`,
        type: 'approved',
        timeRaw: new Date(timeStr),
      });
    }
  });
  timelineEvents.sort((a, b) => a.timeRaw.getTime() - b.timeRaw.getTime());

  // Tabs for DetailLayout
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
      count: assignments.length,
    },
    {
      id: 'history',
      label: 'Riwayat & Lini Masa',
      icon: History,
      count: timelineEvents.length,
    },
  ];

  const taskNumber = task.task_number || `WO-#${task.id}`;

  // 1. Header Component
  const headerContent = (
    <div className="space-y-4">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center space-x-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <button
          type="button"
          onClick={() => navigate('/work-orders')}
          className="hover:text-foreground transition-colors hover:underline"
        >
          Work Order
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
        <span className="font-medium text-foreground font-mono">{taskNumber}</span>
      </nav>

      {/* Main Header Box */}
      <div className="p-5 rounded-2xl border border-border bg-card/95 text-card-foreground shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="p-3 rounded-xl bg-primary/10 text-primary shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold font-mono tracking-tight text-foreground flex items-center gap-1.5">
                {taskNumber}
                <button
                  type="button"
                  onClick={() => handleCopy(taskNumber)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded transition-colors"
                  title="Salin nomor work order"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </h1>

              {getStatusBadge(task.status)}

              <Badge variant="outline" className="text-[11px] font-semibold capitalize bg-muted/50 border-border">
                {task.type_label || (task.provisioning_id ? 'Pemasangan (PSB)' : 'Perbaikan / Maintenance')}
              </Badge>
            </div>

            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-muted-foreground" />
                Pelanggan: <strong className="text-foreground font-semibold">{task.customer?.name || '-'}</strong>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-muted-foreground" />
                Tim: <span className="text-foreground font-semibold">{teamName || 'Belum Ditugaskan'}</span>
              </span>
              <span>&bull;</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                Jadwal: {task.scheduled_date ? formatDate(task.scheduled_date) : 'Hari Ini'}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Back Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/work-orders')}
          className="text-xs font-semibold h-8 shrink-0 self-start md:self-center"
        >
          <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
          Daftar Work Order
        </Button>
      </div>
    </div>
  );

  // 2. Summary Card: Progress Banner
  const summaryCardsContent = (
    <div className="p-5 rounded-2xl border border-border bg-card/60 shadow-xs space-y-3">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Progress Persetujuan Tugas Teknisi
          </span>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold text-foreground">
              {approvedCount} / {total} Personil Teknisi Disetujui
            </span>
            <Badge variant="secondary" className="text-[10px] font-bold">
              {progressPercentage}% Selesai
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Disetujui: <strong className="text-foreground">{approvedCount}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            Terkirim: <strong className="text-foreground">{submittedCount}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Dikembalikan: <strong className="text-foreground">{returnedCount}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            Ditugaskan: <strong className="text-foreground">{assignedCount}</strong>
          </div>
        </div>
      </div>

      <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
        <div
          className="bg-primary h-2.5 rounded-full transition-all duration-500"
          style={{ width: `${progressPercentage}%` }}
        />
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
              {/* Card 1: Data Pelanggan & Lokasi */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Informasi Pelanggan</h3>
                  </div>
                  <Badge variant="outline" className="text-[11px] font-semibold bg-muted/50 border-border">
                    ID: #{task.customer_id || task.customer?.id || '-'}
                  </Badge>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Nama Lengkap</span>
                    <p className="text-sm font-bold text-foreground">{task.customer?.name || '-'}</p>
                    {task.customer?.customer_code && (
                      <span className="text-muted-foreground font-mono text-[11px] block mt-0.5">
                        Kode Pelanggan: {task.customer.customer_code}
                      </span>
                    )}
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Kontak WhatsApp</span>
                    {task.customer?.phone ? (
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-foreground text-sm flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          {task.customer.phone}
                        </span>
                        <a
                          href={`https://wa.me/${task.customer.phone.replace(/^0/, '62').replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 underline"
                        >
                          Buka Chat WA &rarr;
                        </a>
                      </div>
                    ) : (
                      <p className="text-muted-foreground">-</p>
                    )}
                  </div>

                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Alamat Pemasangan</span>
                    <p className="text-foreground leading-relaxed font-medium">
                      {task.customer?.address || task.address || '-'}
                    </p>
                    {task.customer?.latitude && task.customer?.longitude && (
                      <a
                        href={`https://www.google.com/maps?q=${task.customer.latitude},${task.customer.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-primary hover:underline text-[11px] font-medium mt-2 bg-primary/10 px-2.5 py-1 rounded-md border border-primary/20"
                      >
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          Lihat di Google Maps ({task.customer.latitude}, {task.customer.longitude})
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Rincian Tugas & ODP */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Rincian Perintah Kerja</h3>
                  </div>
                  <Badge variant="secondary" className="text-[10px] font-semibold">
                    Work Order
                  </Badge>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Nomor Tugas</span>
                    <p className="font-mono font-bold text-foreground text-sm">{taskNumber}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Jadwal Tanggal</span>
                      <p className="font-semibold text-foreground">
                        {task.scheduled_date ? formatDate(task.scheduled_date) : 'Hari Ini'}
                      </p>
                    </div>

                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Dibuat Pada</span>
                      <p className="font-semibold text-foreground">{formatDate(task.created_at)}</p>
                    </div>
                  </div>

                  {task.odp_name && (
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">ODP & Port Target</span>
                      <span className="inline-flex items-center gap-1.5 bg-muted/60 text-foreground px-2.5 py-1 rounded-md font-mono text-xs border border-border">
                        {task.odp_name} {task.port_number ? `(Port #${task.port_number})` : ''}
                      </span>
                    </div>
                  )}

                  {task.notes && (
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Catatan Khusus</span>
                      <p className="text-foreground leading-relaxed whitespace-pre-wrap bg-muted/40 p-3 rounded-xl border border-border font-medium">
                        {task.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Peta Lokasi Pelanggan jika koordinat tersedia */}
            {task.customer?.latitude && task.customer?.longitude && (
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-rose-500" />
                    <h3 className="text-sm font-bold text-foreground">Peta Lokasi Pemasangan Pelanggan</h3>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">
                    {task.customer.latitude}, {task.customer.longitude}
                  </span>
                </div>
                <div className="h-64 rounded-xl overflow-hidden border border-border">
                  <CustomerMap
                    lat={Number(task.customer.latitude)}
                    lng={Number(task.customer.longitude)}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: PENUGASAN TIM */}
        {/* ========================================================= */}
        {activeTab === 'assignment' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card 1: Informasi Tim Ditugaskan */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Tim Teknisi yang Ditugaskan</h3>
                  </div>
                  <Badge variant="outline" className="text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border-emerald-200">
                    Aktif
                  </Badge>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <span className="text-muted-foreground text-[11px] block mb-0.5">Nama Tim</span>
                    <div className="inline-flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 font-bold text-sm">
                      <Users className="w-4 h-4 text-indigo-500" />
                      <span>{teamName || 'Tim Belum Ditugaskan'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Total Personil Tim</span>
                      <p className="font-semibold text-foreground">{total} Anggota</p>
                    </div>

                    <div>
                      <span className="text-muted-foreground text-[11px] block mb-0.5">Tanggal Penugasan</span>
                      <p className="font-semibold text-foreground">
                        {task.created_at ? formatDate(task.created_at) : '-'}
                      </p>
                    </div>
                  </div>

                  {canAssign && (
                    <div className="pt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate('/work-orders')}
                        className="h-8 text-xs font-semibold text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50"
                      >
                        <Users className="w-3.5 h-3.5 mr-1.5" />
                        Kelola Alokasi di Daftar Work Order
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Anggota Personil Tim */}
              <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">Personil Anggota Tim</h3>
                  </div>
                  <Badge variant="secondary" className="text-[11px] font-semibold">
                    {assignments.length} Teknisi
                  </Badge>
                </div>

                {assignments.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    Belum ada data anggota tim pada work order ini.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {assignments.map((assignment: any) => {
                      const techName = assignment.user?.name || `Teknisi ${assignment.user_id}`;
                      const phone = assignment.user?.phone;
                      const isApproved = assignment.status === 'approved';

                      return (
                        <div
                          key={assignment.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-muted/30 border border-border"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                              {techName.substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                {techName}
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    isApproved ? 'bg-emerald-500' : 'bg-amber-500'
                                  }`}
                                  title={isApproved ? 'Disetujui' : 'Dalam Proses'}
                                />
                              </p>
                              {phone && (
                                <p className="text-[11px] text-muted-foreground font-mono flex items-center gap-1 mt-0.5">
                                  <Phone className="w-3 h-3" />
                                  {phone}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {getStatusBadge(assignment.status)}
                          </div>
                        </div>
                      );
                    })}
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
            {/* Bagian 1: Verifikasi Bersama Tim (Tahap 1) */}
            <div className="p-5 rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/30 dark:bg-sky-950/20 shadow-xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-sky-200 dark:border-sky-900">
                <div className="flex items-center gap-2.5">
                  <FileCheck className="w-5 h-5 text-sky-600" />
                  <div>
                    <h3 className="text-sm font-bold text-sky-950 dark:text-sky-200">
                      1. Verifikasi Bersama Tim (Tahap 1: Pengerjaan)
                    </h3>
                    <p className="text-xs text-sky-700 dark:text-sky-400">
                      Dokumentasi foto lokasi, foto modem ONT terpasang, checklist SOP, dan TTD digital pelanggan (BAST).
                    </p>
                  </div>
                </div>
                <Badge className="bg-sky-600 text-white font-bold text-xs self-start md:self-center">
                  {task.shared_verification?.completed ||
                  task.status === 'completed' ||
                  task.status === 'phase_1_submitted' ||
                  task.status === 'phase_2_complete'
                    ? 'Tahap 1 Selesai'
                    : 'Menunggu Pengerjaan'}
                </Badge>
              </div>

              {/* Photos Before / After & BAST signature */}
              {(task.photos?.before || task.photos?.after || task.customer_signature_url) && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Foto Sebelum (Before)</span>
                    <SmartImage
                      src={task.photos?.before}
                      alt="Sebelum"
                      title="Foto Sebelum Pemasangan"
                      onPreview={(url, title) => setPreviewPhoto({ url, title })}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Foto Sesudah (After)</span>
                    <SmartImage
                      src={task.photos?.after}
                      alt="Sesudah"
                      title="Foto Sesudah Pemasangan"
                      onPreview={(url, title) => setPreviewPhoto({ url, title })}
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-muted-foreground">Tanda Tangan Pelanggan</span>
                    {task.customer_signature_url ? (
                      <div
                        onClick={() =>
                          setPreviewPhoto({
                            url: resolveImgUrl(task.customer_signature_url)!,
                            title: 'Tanda Tangan Digital Pelanggan (BAST)',
                          })
                        }
                        className="h-44 rounded-xl border border-border bg-card p-3 flex items-center justify-center cursor-pointer hover:border-primary transition-all overflow-hidden"
                      >
                        <img
                          src={resolveImgUrl(task.customer_signature_url)}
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
              )}
            </div>

            {/* Bagian 2: Laporan Kehadiran & Absensi Individu (Tahap 2) */}
            <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      2. Laporan Kehadiran & Absensi Anggota Tim (Tahap 2: Absensi di Lokasi)
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Pemeriksaan foto selfie dan bukti penyelesaian masing-masing personil teknisi di lokasi.
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="text-[11px] font-semibold">
                  {assignments.length} Personil
                </Badge>
              </div>

              {assignments.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  Belum ada laporan anggota tim.
                </div>
              ) : (
                <div className="space-y-3">
                  {assignments.map((assignment: any, memberIdx: number) => {
                    const isApproved = assignment.status === 'approved';
                    const isReturned = assignment.status === 'returned';
                    const canReviewMember = canReview && (assignment.status === 'phase_2_complete' || assignment.status === 'submitted');

                    return (
                      <div
                        key={assignment.id}
                        className={`p-4 rounded-xl border transition-all ${
                          isApproved
                            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/20 dark:bg-emerald-950/20'
                            : isReturned
                            ? 'border-rose-200 dark:border-rose-900 bg-rose-50/20 dark:bg-rose-950/20'
                            : 'border-border bg-muted/20'
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-foreground text-sm">
                                {memberIdx + 1}. {assignment.user?.name || `Teknisi ${assignment.user_id}`}
                              </span>
                              {getStatusBadge(assignment.status)}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {assignment.notes || assignment.evidence?.completion_notes || 'Laporan tugas teknisi.'}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs font-semibold"
                              onClick={() => setSelectedAssignment(assignment)}
                            >
                              Lihat Bukti & Kaji
                            </Button>
                            {isApproved && (
                              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-md border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Disetujui
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: RIWAYAT & LINI MASA */}
        {/* ========================================================= */}
        {activeTab === 'history' && (
          <div className="p-5 rounded-2xl border border-border bg-card text-card-foreground shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <History className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">Lini Masa Aktivitas Work Order</h3>
            </div>

            {timelineEvents.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-8">
                Belum ada aktivitas tercatat pada work order ini.
              </div>
            ) : (
              <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {timelineEvents.map((event, idx) => {
                  const isReturned = event.type === 'returned';
                  const isApproved = event.type === 'approved';

                  return (
                    <div key={event.id + idx} className="relative pl-4 group">
                      <div
                        className={`absolute -left-4 top-1 w-2.5 h-2.5 rounded-full border-2 border-card ${
                          isReturned
                            ? 'bg-rose-500'
                            : isApproved
                            ? 'bg-emerald-500'
                            : 'bg-primary'
                        }`}
                      />
                      <div className="bg-muted/30 border border-border rounded-xl p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span
                            className={`font-bold ${
                              isReturned
                                ? 'text-rose-600'
                                : isApproved
                                ? 'text-emerald-600'
                                : 'text-foreground'
                            }`}
                          >
                            {event.description}
                          </span>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {event.time}
                          </span>
                        </div>
                        {event.notes && (
                          <div className="text-xs italic text-rose-700 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg mt-1 border border-rose-200 dark:border-rose-800 font-medium">
                            Catatan: "{event.notes}"
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </DetailLayout>

      {/* Review Dialog Modal */}
      <Dialog
        open={!!selectedAssignment}
        onOpenChange={() => {
          setSelectedAssignment(null);
          setRejectReason('');
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card text-card-foreground shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Review Bukti Pengerjaan - {selectedAssignment?.user?.name || 'Teknisi'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Kaji bukti teknis pengerjaan, foto selfie kehadiran di lokasi, dan checklist SOP.
            </DialogDescription>
          </DialogHeader>

          {selectedAssignment && (
            <div className="space-y-5 py-2 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Foto Selfie Absensi */}
                <div className="space-y-1">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-primary" /> Foto Selfie Kehadiran di Lokasi
                  </span>
                  <SmartImage
                    src={
                      selectedAssignment.evidence?.photo_selfie ||
                      selectedAssignment.evidence?.attendance_photo ||
                      selectedAssignment.photo_selfie
                    }
                    alt="Selfie"
                    title={`Selfie - ${selectedAssignment.user?.name}`}
                    onPreview={(url, title) => setPreviewPhoto({ url, title })}
                  />
                </div>

                {/* Catatan Pengerjaan Teknisi */}
                <div className="space-y-1">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" /> Catatan Pengerjaan Teknisi
                  </span>
                  <div className="p-3.5 rounded-xl border border-border bg-muted/30 text-foreground font-medium leading-relaxed min-h-[140px]">
                    {selectedAssignment.notes ||
                      selectedAssignment.evidence?.notes ||
                      selectedAssignment.evidence?.completion_notes ||
                      'Tidak ada catatan khusus.'}
                  </div>
                </div>
              </div>

              {/* Map Geofence jika ada koordinat */}
              {selectedAssignment.evidence?.latitude && selectedAssignment.evidence?.longitude && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" /> Lokasi GPS Lapangan (Absensi Pengerjaan)
                    </span>
                    {selectedAssignment.evidence.accuracy && (
                      <span className="text-[11px] text-muted-foreground font-mono">
                        Akurasi: ±{selectedAssignment.evidence.accuracy} meter
                      </span>
                    )}
                  </div>
                  <div className="h-48 rounded-xl overflow-hidden border border-border">
                    <CustomerMap
                      lat={Number(selectedAssignment.evidence.latitude)}
                      lng={Number(selectedAssignment.evidence.longitude)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dialog Action Buttons */}
          {selectedAssignment && (
            <div className="pt-3 border-t border-border space-y-3">
              {selectedAssignment.status === 'approved' ? (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Bukti pengerjaan teknisi ini telah disetujui resmi.
                  </span>
                  <Badge className="bg-emerald-600 text-white font-bold">Approved</Badge>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Alasan Penolakan (Hanya jika bukti ditolak):
                    </label>
                    <textarea
                      className="w-full border border-border rounded-xl p-2.5 text-xs bg-card text-foreground focus:ring-2 focus:ring-primary outline-none resize-none"
                      rows={2}
                      placeholder="Tuliskan catatan perbaikan untuk teknisi..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    />
                  </div>

                  <DialogFooter className="gap-2 sm:gap-0">
                    <Button
                      variant="outline"
                      className="text-rose-600 border-rose-200 hover:bg-rose-50 text-xs font-semibold"
                      onClick={handleReject}
                      disabled={isRejecting || isApproving}
                    >
                      {isRejecting ? 'Menolak...' : 'Kembalikan ke Teknisi'}
                    </Button>
                    <Button
                      className="bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold"
                      onClick={handleApprove}
                      disabled={isApproving || isRejecting}
                    >
                      {isApproving ? 'Menyetujui...' : 'Setujui Bukti (Approve)'}
                    </Button>
                  </DialogFooter>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Enlarged Photo Preview Modal */}
      {previewPhoto && (
        <ImagePreviewModal
          isOpen={!!previewPhoto}
          onClose={() => setPreviewPhoto(null)}
          imageUrl={previewPhoto.url}
          title={previewPhoto.title}
        />
      )}
    </div>
  );
};

export default TaskDetail;
