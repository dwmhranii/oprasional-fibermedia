import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { workOrderService } from '../../lib/workOrderService';
import type { 
  WorkOrderItem, 
  WorkOrderPriority, 
  WorkOrderTab, 
  WorkOrderCounts 
} from '../../types/workOrder';
import { formatDate } from '../../lib/formatters';
import { apiClient } from '../../lib/api';
import { 
  Layers, 
  Search, 
  RotateCw, 
  Wrench, 
  AlertTriangle, 
  Users, 
  CheckCircle2, 
  Eye, 
  Radio,
  Calendar,
  Inbox,
  UserPlus,
  Zap,
  ShieldCheck,
  Clock,
  Filter,
  PauseCircle,
  CheckCheck,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { SlaCountdown } from '../complaints/SlaCountdown';
import { UnifiedTicketDetailModal } from '../common/UnifiedTicketDetailModal';
import { QaCountdownBadge } from '../../../../shared/ui/QaCountdownBadge';
import { PageHeader } from '../../../../shared/ui/PageHeader';
import { StatCards, StatCardItem } from '../../../../shared/ui/StatCards';
import { LIFECYCLE_TAB_LABELS, STATUS_LABELS } from '../../../../shared/i18n/id';
import { useAuth } from '../../context/AuthContext';

export const AdminWorkOrderList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, isSuperadmin } = useAuth();

  const [activeTab, setActiveTab] = useState<WorkOrderTab>('all');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'psb' | 'complaint'>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Permission helpers
  const canAssign = isSuperadmin || can('complaints.assign') || can('psb.manage');

  // Modal detail
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<{ type: 'psb' | 'complaint'; id: number } | null>(null);

  // Quick Assign Modal
  const [quickAssignOpen, setQuickAssignOpen] = useState(false);
  const [targetWorkOrder, setTargetWorkOrder] = useState<WorkOrderItem | null>(null);
  const [assignMode, setAssignMode] = useState<'auto' | 'manual'>('auto');
  const [selectedAssignTeamId, setSelectedAssignTeamId] = useState<string>('');
  const [assignNotes, setAssignNotes] = useState<string>('');

  // Teams list
  const { data: teams = [] } = useQuery<any[]>({
    queryKey: ['admin', 'teams-selection'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/teams');
      return Array.isArray(res) ? res : (res?.data || []);
    },
    staleTime: 60000,
  });

  const { data, isLoading, isFetching, refetch } = useQuery<{
    data: WorkOrderItem[];
    counts: WorkOrderCounts;
    total: number;
  }>({
    queryKey: ['admin', 'work-orders', activeTab, teamFilter, typeFilter, dateFilter, searchQuery],
    queryFn: () => workOrderService.getAdminWorkOrders({
      tab: activeTab,
      team: teamFilter,
      type: typeFilter,
      date: dateFilter,
      search: searchQuery,
    }),
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });

  const quickAssignMutation = useMutation({
    mutationFn: async (payload: {
      ticketType: string;
      ticketId: number;
      teamId?: number;
      mode: 'auto' | 'manual';
      reason: string;
    }) => {
      if (payload.mode === 'auto') {
        return await apiClient.post(`/dispatch/tickets/${payload.ticketType}/${payload.ticketId}/dispatch-now`, {
          reason: payload.reason,
        });
      } else {
        return await apiClient.post('/dispatch/manual-assign', {
          ticket_type: payload.ticketType,
          ticket_id: payload.ticketId,
          team_id: payload.teamId,
          reason: payload.reason,
        });
      }
    },
    onSuccess: (res: any, vars) => {
      // apiClient.post meng-unwrap response Laravel { success: true, data: { ... } } dan mengembalikan data.data
      // Mode auto: res berisi { assigned: boolean, status: string, ... }
      // Mode manual: res berisi { assigned: true, status: 'assigned', team: { ... } }
      const isAuto = vars.mode === 'auto';
      const isAssigned = res?.assigned !== false && res?.success !== false;

      if (isAuto && res?.assigned === false) {
        toast.info(res?.message || 'Tidak ada tim siap saat ini untuk giliran Round Robin.');
        return;
      }

      if (isAssigned) {
        toast.success(res?.message || (isAuto ? 'Tiket berhasil dibagikan otomatis via Round Robin.' : 'Tim teknisi berhasil ditugaskan.'));
        setQuickAssignOpen(false);
        setTargetWorkOrder(null);
        setSelectedAssignTeamId('');
        setAssignNotes('');
        refetch();
        queryClient.invalidateQueries({ queryKey: ['admin', 'work-orders'] });
        queryClient.invalidateQueries({ queryKey: ['adminProvisionings'] });
      } else {
        toast.error(res?.message || 'Gagal memproses penugasan.');
      }
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Terjadi kesalahan sistem penugasan.');
    },
  });

  const handleOpenQuickAssign = (wo: WorkOrderItem) => {
    setTargetWorkOrder(wo);
    setAssignMode('auto');
    setSelectedAssignTeamId('');
    setAssignNotes('');
    setQuickAssignOpen(true);
  };

  const handleQuickAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetWorkOrder) return;

    if (assignMode === 'manual' && !selectedAssignTeamId) {
      toast.error('Pilih tim teknisi untuk penugasan manual.');
      return;
    }

    quickAssignMutation.mutate({
      ticketType: targetWorkOrder.type,
      ticketId: targetWorkOrder.raw_id,
      mode: assignMode,
      teamId: assignMode === 'manual' ? parseInt(selectedAssignTeamId) : undefined,
      reason: assignNotes.trim() || (assignMode === 'auto' ? 'Penugasan otomatis Round Robin oleh admin' : 'Penugasan manual tim oleh admin'),
    });
  };

  const rawWorkOrders = data?.data || [];
  const workOrders = activeTab === 'all'
    ? rawWorkOrders
    : rawWorkOrders.filter((wo) => (wo.lifecycle_stage || wo.tab_category) === activeTab);
  const counts: WorkOrderCounts = {
    all: data?.counts?.all ?? 0,
    unassigned: data?.counts?.unassigned ?? 0,
    waiting_acceptance: data?.counts?.waiting_acceptance ?? 0,
    in_progress: data?.counts?.in_progress ?? 0,
    pending_customer: data?.counts?.pending_customer ?? 0,
    qa_review: data?.counts?.qa_review ?? 0,
    admin_approval: data?.counts?.admin_approval ?? 0,
    needs_review: data?.counts?.needs_review ?? 0,
    completed: data?.counts?.completed ?? 0,
    cancelled: data?.counts?.cancelled ?? 0,
    sla_breached: data?.counts?.sla_breached ?? 0,
  };

  // StatCards data (6 KPI ringkas selaras lintas portal)
  const statCardItems: StatCardItem[] = [
    {
      title: 'Semua Work Order',
      value: counts.all,
      icon: Layers,
      color: 'primary',
      description: 'Total tiket PSB & pengaduan',
      onClick: () => setActiveTab('all'),
    },
    {
      title: LIFECYCLE_TAB_LABELS.unassigned,
      value: counts.unassigned,
      icon: Clock,
      color: 'warning',
      description: 'Menunggu penugasan tim',
      onClick: () => setActiveTab('unassigned'),
    },
    {
      title: 'Dikerjakan & Dijeda',
      value: counts.in_progress + (counts.pending_customer || 0),
      icon: Wrench,
      color: 'info',
      description: `${counts.in_progress} aktif • ${counts.pending_customer || 0} dijeda`,
      onClick: () => setActiveTab('in_progress'),
    },
    {
      title: LIFECYCLE_TAB_LABELS.qa_review,
      value: counts.qa_review,
      icon: ShieldCheck,
      color: 'purple',
      description: 'Tinjauan 1 (batas 15 mnt)',
      onClick: () => setActiveTab('qa_review'),
    },
    {
      title: LIFECYCLE_TAB_LABELS.admin_approval,
      value: counts.admin_approval,
      icon: CheckCheck,
      color: 'success',
      description: 'Siap keputusan akhir Admin',
      onClick: () => setActiveTab('admin_approval'),
    },
    {
      title: 'SLA Terlampaui',
      value: counts.sla_breached ?? 0,
      icon: AlertTriangle,
      color: (counts.sla_breached ?? 0) > 0 ? 'danger' : 'primary',
      description: 'Tiket melewati target SLA',
      onClick: () => setActiveTab('in_progress'),
    },
  ];

  // 8 Tab Siklus Hidup Bersih
  const tabs: { key: WorkOrderTab; label: string; count: number }[] = [
    { key: 'all', label: LIFECYCLE_TAB_LABELS.all, count: counts.all },
    { key: 'unassigned', label: LIFECYCLE_TAB_LABELS.unassigned, count: counts.unassigned },
    { key: 'in_progress', label: LIFECYCLE_TAB_LABELS.in_progress, count: counts.in_progress },
    { key: 'pending_customer', label: LIFECYCLE_TAB_LABELS.pending_customer, count: counts.pending_customer || 0 },
    { key: 'qa_review', label: LIFECYCLE_TAB_LABELS.qa_review, count: counts.qa_review },
    { key: 'admin_approval', label: LIFECYCLE_TAB_LABELS.admin_approval, count: counts.admin_approval },
    { key: 'completed', label: LIFECYCLE_TAB_LABELS.completed, count: counts.completed },
    { key: 'cancelled', label: LIFECYCLE_TAB_LABELS.cancelled, count: counts.cancelled || 0 },
  ];

  const getPriorityBadge = (priority: WorkOrderPriority) => {
    switch (priority) {
      case 'critical':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white shadow-xs animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-white" />
            CRITICAL
          </span>
        );
      case 'high':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-800">
            High
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            Medium
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground border border-border">
            Low
          </span>
        );
    }
  };

  const getStatusBadge = (
    status: string,
    tabCat?: string,
    reviewStatus?: string,
    isAdminFinalized?: boolean,
    lifecycleLabel?: string,
    isRework?: boolean,
    isQaExpired?: boolean
  ) => {
    const s = (status || '').toLowerCase();
    const effectiveStage = tabCat;

    if (effectiveStage === 'cancelled' || s === 'cancelled' || s === 'failed') {
      return (
        <Badge variant="destructive" className="font-semibold text-[10px]">
          {lifecycleLabel || STATUS_LABELS.ticket.cancelled}
        </Badge>
      );
    }

    if (isAdminFinalized || effectiveStage === 'completed') {
      return (
        <Badge className="bg-emerald-600 text-white border-0 font-semibold text-[10px] flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          {lifecycleLabel || STATUS_LABELS.ticket.completed}
        </Badge>
      );
    }

    if (isRework || (effectiveStage === 'in_progress' && reviewStatus === 'rework')) {
      return (
        <Badge className="bg-amber-600 text-white border-0 font-semibold text-[10px] flex items-center gap-1">
          <RotateCcw className="w-3 h-3" />
          {lifecycleLabel || STATUS_LABELS.review.rework}
        </Badge>
      );
    }

    if (effectiveStage === 'qa_review') {
      return (
        <Badge className="bg-purple-600 text-white border-0 font-semibold text-[10px]">
          {lifecycleLabel || STATUS_LABELS.review.pending_qa}
        </Badge>
      );
    }

    if (effectiveStage === 'admin_approval') {
      const cls =
        reviewStatus === 'flagged'
          ? 'bg-rose-600 text-white'
          : isQaExpired || reviewStatus === 'expired_to_admin'
          ? 'bg-amber-600 text-white'
          : 'bg-blue-600 text-white';
      return (
        <Badge className={`${cls} border-0 font-semibold text-[10px]`}>
          {lifecycleLabel || STATUS_LABELS.ticket.resolved}
        </Badge>
      );
    }

    if (tabCat === 'unassigned' || s === 'unassigned' || s === 'pending' || s === 'open' || s === 'escalated_to_admin') {
      return (
        <Badge variant="secondary" className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 text-[10px] font-bold">
          {lifecycleLabel || STATUS_LABELS.ticket.unassigned}
        </Badge>
      );
    }

    switch (s) {
      case 'assigned':
      case 'in_progress':
        return (
          <Badge className="bg-indigo-600 text-white border-0 font-semibold text-[10px]">
            {lifecycleLabel || STATUS_LABELS.ticket.in_progress}
          </Badge>
        );
      case 'on_the_way':
        return (
          <Badge className="bg-sky-600 text-white border-0 font-semibold text-[10px]">
            {STATUS_LABELS.ticket.on_the_way}
          </Badge>
        );
      case 'phase_1_done':
      case 'phase_1_submitted':
      case 'phase_1_completed':
        return (
          <Badge className="bg-teal-600 text-white border-0 font-semibold text-[10px]">
            {lifecycleLabel || 'Tahap 1 Selesai (Menunggu Absen)'}
          </Badge>
        );
      case 'pending_customer':
        return (
          <Badge className="bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 font-semibold text-[10px] flex items-center gap-1">
            <PauseCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
            {STATUS_LABELS.ticket.pending_customer}
          </Badge>
        );
      case 'resolved':
        return (
          <Badge className="bg-blue-600 text-white border-0 font-semibold text-[10px]">
            {lifecycleLabel || STATUS_LABELS.ticket.resolved}
          </Badge>
        );
      case 'returned':
        return (
          <Badge className="bg-amber-600 text-white border-0 font-semibold text-[10px]">
            {STATUS_LABELS.review.rework}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="font-semibold text-[10px]">
            {lifecycleLabel || status}
          </Badge>
        );
    }
  };

  const handleRowClick = (wo: WorkOrderItem) => {
    setSelectedTicket({
      type: wo.type,
      id: wo.raw_id,
    });
    setDetailModalOpen(true);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* 1. PageHeader */}
      <PageHeader
        title="Work Order Operasional"
        description="Pantau daftar tugas gabungan pasang baru (PSB) dan penanganan gangguan lintas tim teknisi lapangan."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/network/map')}
              className="text-xs h-9 text-primary border-primary/30 hover:bg-primary/10 font-bold"
            >
              <Radio className="w-3.5 h-3.5 mr-1.5 text-primary" />
              Peta Jaringan
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-xs h-9"
            >
              <RotateCw className={`w-3.5 h-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
              Muat Ulang
            </Button>
          </div>
        }
      />

      {/* 2. StatCards */}
      <StatCards items={statCardItems} columns={6} />

      {/* 3. Tab Navigation Toolbar */}
      <div className="bg-card p-2 rounded-2xl border border-border shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Filter Bar */}
      <div className="bg-card p-4 rounded-2xl border border-border shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nomor tugas, pelanggan, alamat..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-muted/40 border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          {/* Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="w-full text-xs bg-muted/40 border border-border text-foreground rounded-xl px-3 py-2 font-medium outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">Semua Jenis Pekerjaan</option>
              <option value="psb">Pemasangan (PSB)</option>
              <option value="complaint">Pengaduan Gangguan</option>
            </select>
          </div>

          {/* Team Filter */}
          <div>
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              className="w-full text-xs bg-muted/40 border border-border text-foreground rounded-xl px-3 py-2 font-medium outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">Semua Tim Teknisi</option>
              {teams.map((t: any) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date Filter */}
          <div className="relative">
            <Calendar className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-muted/40 border border-border text-foreground rounded-xl text-xs outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>
      </div>

      {/* 5. Table Content */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/50 border-b border-border text-muted-foreground font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Tipe & Tiket</th>
                <th className="py-3 px-4">Pelanggan & Lokasi</th>
                <th className="py-3 px-4">Tim Bertugas</th>
                <th className="py-3 px-4">Prioritas & SLA</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <RotateCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                    Memuat antrean work order...
                  </td>
                </tr>
              ) : workOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-muted-foreground space-y-2">
                    <Inbox className="w-10 h-10 text-muted-foreground/50 mx-auto stroke-1" />
                    <p className="font-semibold text-foreground text-sm">
                      Tidak ada data work order pada kriteria ini.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Coba sesuaikan tab atau filter pencarian Anda.
                    </p>
                  </td>
                </tr>
              ) : (
                workOrders.map((wo) => {
                  const isPsb = wo.type === 'psb';

                  return (
                    <tr
                      key={wo.id}
                      onClick={() => handleRowClick(wo)}
                      className="hover:bg-muted/40 cursor-pointer transition-colors"
                    >
                      {/* Ticket & Type */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              isPsb
                                ? 'bg-sky-500/10 text-sky-600 border border-sky-300'
                                : 'bg-rose-500/10 text-rose-600 border border-rose-300'
                            }`}
                          >
                            {isPsb ? <Wrench className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                            {isPsb ? 'PSB' : 'Pengaduan'}
                          </span>
                          <p className="font-mono font-bold text-foreground text-xs">
                            {wo.ticket_number || wo.id}
                          </p>
                          <span className="text-[10px] text-muted-foreground block">
                            {formatDate(wo.created_at)}
                          </span>
                        </div>
                      </td>

                      {/* Customer & Address */}
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        <div className="space-y-0.5">
                          <p className="font-bold text-foreground">{wo.customer_name}</p>
                          <p className="text-muted-foreground font-mono text-[11px]">{wo.customer_phone}</p>
                          <p className="text-muted-foreground text-[11px] line-clamp-2 leading-relaxed">
                            {wo.customer_address}
                          </p>
                          {wo.area && (
                            <span className="text-[10px] text-muted-foreground font-medium">Area: {wo.area}</span>
                          )}
                        </div>
                      </td>

                      {/* Team with Quick Assign Button (hanya saat belum ditugaskan atau baru assigned & belum OTW/bekerja) */}
                      <td className="py-3.5 px-4 align-top">
                        {(() => {
                          const woStatus = String(wo.status || '').toLowerCase();
                          const assignable =
                            (wo as any).can_modify_assignment !== undefined
                              ? Boolean((wo as any).can_modify_assignment)
                              : ['open', 'unassigned', 'pending', 'queued', 'assigned', 'accepted'].includes(woStatus) &&
                                !(wo as any).phase_1_done &&
                                !(wo as any).phase_2_done;

                          if (wo.assigned_team && wo.assigned_team !== 'Belum Ditugaskan') {
                            return (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 font-bold text-primary">
                                  <Users className="w-3.5 h-3.5 text-primary shrink-0" />
                                  <span>{wo.assigned_team}</span>
                                </div>
                                {canAssign && assignable && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenQuickAssign(wo);
                                    }}
                                    className="text-[10px] text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                                  >
                                    Ganti Tim
                                  </button>
                                )}
                              </div>
                            );
                          }

                          return canAssign && assignable ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenQuickAssign(wo);
                              }}
                              className="h-7 text-xs border-indigo-300 text-indigo-700 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40 hover:bg-indigo-100 font-bold"
                            >
                              <UserPlus className="w-3.5 h-3.5 mr-1" />
                              Tugaskan Tim
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Belum Ditugaskan</span>
                          );
                        })()}
                      </td>

                      {/* Priority & SLA */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="space-y-1.5">
                          <div>{getPriorityBadge(wo.priority)}</div>
                          {wo.sla_due_at && (
                            <div className="text-[10px] bg-muted/40 p-1 rounded-md border border-border inline-block">
                              <SlaCountdown
                                dueAt={wo.sla_due_at}
                                isPaused={Boolean(wo.is_paused || wo.status === 'pending_customer' || wo.status === 'menunggu_pelanggan')}
                                pauseReasonType={wo.sla_pause_reason_type ?? (wo.status === 'pending_customer' ? 'customer' : null)}
                                isAdminFinalized={Boolean(wo.is_admin_finalized)}
                                isResolved={Boolean(wo.is_admin_finalized)}
                                isCancelled={wo.status === 'cancelled'}
                                isBreached={Boolean(wo.is_sla_breached)}
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="space-y-1.5">
                          <div>
                            {getStatusBadge(
                              wo.status,
                              wo.lifecycle_stage || wo.tab_category,
                              wo.review_status,
                              wo.is_admin_finalized,
                              wo.lifecycle_label,
                              wo.is_rework,
                              wo.is_qa_expired
                            )}
                          </div>
                          {wo.review_status === 'approved' && !wo.is_admin_finalized && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 dark:text-blue-400 bg-blue-500/10 border border-blue-500/30 rounded-full px-2 py-0.5">
                              <ShieldCheck className="w-3 h-3" />
                              Tinjauan 2: Butuh Approval Admin
                            </span>
                          )}
                          {(wo.qa_deadline_at || wo.qa_bypassed_timeout || wo.is_qa_expired) && (
                            <div>
                              <QaCountdownBadge
                                deadlineAt={wo.qa_deadline_at}
                                isExpired={wo.is_qa_expired}
                                bypassedTimeout={wo.qa_bypassed_timeout}
                                reviewStatus={wo.review_status}
                                size="sm"
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {canAssign && (!wo.assigned_team || wo.assigned_team === 'Belum Ditugaskan') && (
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenQuickAssign(wo);
                              }}
                              className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer shadow-xs"
                            >
                              Tugaskan
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRowClick(wo);
                            }}
                            className="h-7 text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            Detail
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Assign Dialog */}
      <Dialog open={quickAssignOpen} onOpenChange={setQuickAssignOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl bg-card text-card-foreground border border-border shadow-2xl">
          <form onSubmit={handleQuickAssignSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                <Users className="w-5 h-5 text-primary" />
                Tugaskan Tim Teknisi
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Tiket: <strong className="font-mono text-foreground">{targetWorkOrder?.ticket_number || targetWorkOrder?.id}</strong> &bull; Pelanggan: <strong className="text-foreground">{targetWorkOrder?.customer_name}</strong>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-1">
              {/* Pilihan Metode Penugasan */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Metode Penugasan</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignMode('auto')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                      assignMode === 'auto'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Zap className="w-3.5 h-3.5" />
                      Round Robin
                    </div>
                    <span className="text-[10px] font-normal block opacity-80">
                      Otomatis ke tim siap absen
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAssignMode('manual')}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold transition-all ${
                      assignMode === 'manual'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Users className="w-3.5 h-3.5" />
                      Pilih Manual
                    </div>
                    <span className="text-[10px] font-normal block opacity-80">
                      Tentukan tim spesifik
                    </span>
                  </button>
                </div>
              </div>

              {/* Dropdown Tim Manual */}
              {assignMode === 'manual' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Pilih Tim Teknisi <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedAssignTeamId}
                    onChange={(e) => setSelectedAssignTeamId(e.target.value)}
                    className="w-full text-xs bg-muted/40 border border-border text-foreground rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-primary/20"
                    required
                  >
                    <option value="">-- Pilih Tim Tersedia --</option>
                    {teams.map((team: any) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Catatan Penugasan */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Catatan Tambahan</label>
                <textarea
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Tambahkan catatan khusus penugasan..."
                  rows={2}
                  className="w-full text-xs bg-muted/40 border border-border text-foreground rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuickAssignOpen(false)}
                className="text-xs"
              >
                Batal
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={quickAssignMutation.isPending}
                className="text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
              >
                {quickAssignMutation.isPending ? 'Menugaskan...' : 'Tugaskan Sekarang'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Unified Ticket Detail Modal */}
      {selectedTicket && (
        <UnifiedTicketDetailModal
          open={detailModalOpen}
          onOpenChange={(open) => {
            setDetailModalOpen(open);
            if (!open) {
              setSelectedTicket(null);
              refetch();
            }
          }}
          ticketType={selectedTicket.type}
          ticketId={selectedTicket.id}
        />
      )}
    </div>
  );
};

export default AdminWorkOrderList;
