import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Server,
  Plus,
  Eye,
  Database,
  CheckCircle,
  Clock,
  XCircle,
  Users,
  RefreshCw,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

import { PageHeader } from '../../../../shared/ui/PageHeader';
import { StatCards, StatItem } from '../../../../shared/ui/StatCards';
import { FilterBar } from '../../../../shared/ui/FilterBar';
import { DataTable, ColumnDef } from '../../../../shared/ui/DataTable';
import { StatusBadge } from '../../../../shared/ui/StatusBadge';
import { UnifiedTicketDetailModal } from '../common/UnifiedTicketDetailModal';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../lib/api';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../lib/formatters';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

interface ProvisioningManagementProps {
  isEmbedded?: boolean;
  initialStatusFilter?: string;
  queueTab?: 'waiting_acc' | 'unassigned' | 'installation' | 'qa_validation' | 'admin_approval' | 'completed' | 'cancelled' | 'all';
  onOpenWalkInModal?: () => void;
}

export const ProvisioningManagement: React.FC<ProvisioningManagementProps> = ({
  isEmbedded = false,
  initialStatusFilter = 'all',
  queueTab = 'all',
  onOpenWalkInModal,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, isSuperadmin } = useAuth();

  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 400);
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [bfassStatusFilter, setBfassStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const canManage = isSuperadmin || can('psb.manage');
  const canAssign = isSuperadmin || can('psb.manage') || can('complaints.assign') || can('workorders.view') || can('tasks.assign_manual') || can('assign_tasks');
  const canCreate = isSuperadmin || can('submissions.create') || can('psb.manage');

  // Query tim teknisi untuk modal penugasan manual
  const { data: teamsData } = useQuery({
    queryKey: ['teams', 'list'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/teams');
      return Array.isArray(res) ? res : res?.data || [];
    },
  });
  const teams = Array.isArray(teamsData) ? teamsData : [];

  // State untuk Quick Assign Modal & Unified Ticket Review Modal
  const [quickAssignOpen, setQuickAssignOpen] = useState(false);
  const [targetProv, setTargetProv] = useState<any>(null);
  const [assignMode, setAssignMode] = useState<'auto' | 'manual'>('auto');
  const [selectedAssignTeamId, setSelectedAssignTeamId] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [reviewModalTaskId, setReviewModalTaskId] = useState<number | null>(null);

  const quickAssignMutation = useMutation({
    mutationFn: async (payload: {
      provId: number;
      mode: 'auto' | 'manual';
      teamId?: number;
      reason: string;
    }) => {
      return await apiClient.post(`/provisionings/${payload.provId}/assign-task`, {
        mode: payload.mode,
        team_id: payload.teamId,
        reason: payload.reason,
      });
    },
    onSuccess: (res: any, vars) => {
      if (vars.mode === 'auto') {
        if (res?.success) {
          toast.success(res?.message || 'Tiket berhasil dibagikan otomatis via Round Robin.');
        } else {
          toast.info(res?.message || 'Tidak ada tim siap saat ini untuk giliran Round Robin.');
        }
      } else {
        toast.success(res?.message || 'Tim teknisi berhasil ditugaskan.');
      }
      setQuickAssignOpen(false);
      setTargetProv(null);
      setSelectedAssignTeamId('');
      setAssignNotes('');
      refetch();
      queryClient.invalidateQueries({ queryKey: ['adminProvisionings'] });
      queryClient.invalidateQueries({ queryKey: ['provisioningStats'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'work-orders'] });
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Gagal memproses penugasan tim.');
    },
  });

  const handleOpenQuickAssign = (prov: any) => {
    setTargetProv(prov);
    setAssignMode('auto');
    setSelectedAssignTeamId('');
    setAssignNotes('');
    setQuickAssignOpen(true);
  };

  const handleQuickAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProv) return;

    if (assignMode === 'manual' && !selectedAssignTeamId) {
      toast.error('Pilih salah satu tim teknisi.');
      return;
    }

    quickAssignMutation.mutate({
      provId: targetProv.id,
      mode: assignMode,
      teamId: assignMode === 'manual' ? parseInt(selectedAssignTeamId) : undefined,
      reason:
        assignNotes.trim() ||
        (assignMode === 'auto'
          ? 'Penugasan otomatis Round Robin PSB oleh admin'
          : 'Penugasan manual tim oleh admin'),
    });
  };

  // Update status filter if initialStatusFilter changes
  useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      setPage(1);
    }
  }, [initialStatusFilter]);

  // Query live provisioning list
  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: [
      'adminProvisionings',
      'list',
      {
        page,
        queueTab,
        status: statusFilter,
        bfass_status: bfassStatusFilter,
        search: debouncedSearch,
        sortOrder,
      },
    ],
    queryFn: async () => {
      let url = `/provisionings?page=${page}&per_page=10`;
      if (queueTab && queueTab !== 'all') {
        url += `&queue_tab=${queueTab}`;
      }
      if (statusFilter && statusFilter !== 'all') {
        url += `&status=${statusFilter}`;
      }
      if (bfassStatusFilter && bfassStatusFilter !== 'all') {
        url += `&bfass_status=${bfassStatusFilter}`;
      }
      if (debouncedSearch) {
        url += `&search=${encodeURIComponent(debouncedSearch)}`;
      }
      if (sortOrder) {
        url += `&sort_order=${sortOrder}`;
      }
      const response = await apiClient.get<any>(url);
      const items = response.data || response.items || (Array.isArray(response) ? response : []);
      return {
        provisionings: items,
        meta: response.meta || { current_page: 1, last_page: 1, total: items.length },
      };
    },
  });

  const provisioningsList = data?.provisionings || [];
  const metaData = data?.meta || { current_page: 1, last_page: 1, total: 0 };

  const totalCount = metaData.total || provisioningsList.length;
  const successCount = provisioningsList.filter(
    (p: any) => p.status === 'success' || p.status === 'completed'
  ).length;
  const pendingCount = provisioningsList.filter(
    (p: any) => p.status === 'pending' || p.status === 'processing' || p.status === 'ready'
  ).length;
  const failedCount = provisioningsList.filter(
    (p: any) => p.status === 'failed' || p.bfass_status === 'failed'
  ).length;

  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setBfassStatusFilter('all');
    setSortOrder('desc');
    setPage(1);
  };

  const statItems: StatItem[] = [
    {
      id: 'total',
      title: 'Total Provisi',
      value: totalCount,
      subtitle: 'Semua status antrean',
      icon: Database,
      variant: 'default',
    },
    {
      id: 'success',
      title: 'Berhasil',
      value: successCount,
      subtitle: 'Selesai & terhubung',
      icon: CheckCircle,
      variant: 'success',
    },
    {
      id: 'pending',
      title: 'Antrean Pending',
      value: pendingCount,
      subtitle: 'Menunggu proses instalasi',
      icon: Clock,
      variant: 'warning',
    },
    {
      id: 'failed',
      title: 'Gagal Sinkron',
      value: failedCount,
      subtitle: 'Perlu provisi ulang',
      icon: XCircle,
      variant: 'danger',
    },
  ];

  const columns: ColumnDef<any>[] = [
    {
      key: 'provisioning_number',
      header: 'No. Provisi & Sub ID',
      sortable: true,
      render: (prov) => (
        <div className="space-y-0.5">
          <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20 inline-block">
            {prov.provisioning_number || `PRV-${prov.id}`}
          </span>
          <span className="text-[11px] text-muted-foreground font-mono block">
            Sub ID: #{prov.submission_id || '-'}
          </span>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Pelanggan',
      render: (prov) => {
        const customerName =
          prov.submission?.customer_name ||
          prov.customer_name ||
          prov.submission?.name ||
          prov.submission?.customer?.name ||
          prov.user?.name ||
          '-';
        const customerPhone =
          prov.submission?.phone ||
          prov.phone ||
          prov.submission?.customer?.phone ||
          '';

        return (
          <div className="space-y-0.5 max-w-[200px]">
            <span className="font-semibold text-xs text-foreground block truncate" title={customerName}>
              {customerName}
            </span>
            {customerPhone && (
              <span className="text-[11px] text-muted-foreground font-mono block">
                {customerPhone}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'odp',
      header: 'ODP',
      render: (prov) => {
        const displayOdp = prov.odp || prov.bfass_response?.manual_provisioning?.odp || '-';
        return <span className="font-mono text-xs text-foreground">{displayOdp}</span>;
      },
    },
    {
      key: 'team',
      header: 'Tim Teknisi',
      render: (prov) => {
        const assignedTeamName = prov.assigned_team || prov.tasks?.[0]?.assigned_team;
        const taskId = prov.task_id || prov.tasks?.[0]?.id;
        const taskNumber = prov.task_number || prov.tasks?.[0]?.task_number;

        if (assignedTeamName && assignedTeamName !== 'Belum Ditugaskan') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 font-bold text-xs text-foreground bg-accent/60 px-2 py-0.5 rounded border border-border">
                <Users className="w-3 h-3 text-primary shrink-0" />
                <span>{assignedTeamName}</span>
              </span>
              {taskNumber && taskId && (
                <button
                  type="button"
                  onClick={() => navigate(`/work-orders/${taskId}`)}
                  className="text-[11px] font-mono text-muted-foreground hover:text-primary block underline text-left"
                  title="Buka Work Order"
                >
                  {taskNumber}
                </button>
              )}
            </div>
          );
        }

        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-800 text-white dark:bg-slate-700 dark:text-slate-100 border border-slate-700">
              Belum Ditugaskan
            </span>
            {taskNumber && taskId && (
              <button
                type="button"
                onClick={() => navigate(`/work-orders/${taskId}`)}
                className="text-[11px] font-mono text-muted-foreground hover:text-primary block underline text-left"
                title="Buka Work Order"
              >
                {taskNumber}
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status Provisi & Tugas',
      render: (prov) => {
        const st = String(prov.status || '').toLowerCase();
        let variant: 'default' | 'success' | 'warning' | 'danger' | 'info' = 'default';
        let label = prov.status || 'Draft';
        if (st === 'success' || st === 'completed' || st === 'active') {
          variant = 'success';
          label = st === 'active' ? 'Layanan Aktif' : 'Berhasil';
        } else if (st === 'processing' || st === 'in_progress') {
          variant = 'info';
          label = 'Diproses';
        } else if (st === 'ready' || st === 'pending') {
          variant = 'warning';
          label = 'Menunggu';
        } else if (st === 'failed') {
          variant = 'danger';
          label = 'Gagal';
        }
        return (
          <div className="space-y-1">
            <StatusBadge status={st} label={label} variant={variant} />
            {prov.lifecycle_label && (
              <span className="block text-[10px] font-semibold text-muted-foreground">
                {prov.lifecycle_label}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'bfass_status',
      header: 'Status BFASS',
      render: (prov) => {
        const bfassSt = String(prov.bfass_status || '').toLowerCase();
        if (bfassSt === 'success' || bfassSt === 'synced' || bfassSt === 'active') {
          return (
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs">
              BFASS Tersinkron
            </Badge>
          );
        }
        if (bfassSt === 'pending' || bfassSt === 'ready') {
          return (
            <Badge variant="outline" className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-xs">
              BFASS Menunggu
            </Badge>
          );
        }
        if (bfassSt === 'failed' || bfassSt === 'error') {
          return (
            <div className="space-y-0.5">
              <Badge variant="outline" className="bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20 text-xs font-bold">
                BFASS Gagal
              </Badge>
              {prov.retry_count > 0 && (
                <span className="text-[10px] text-red-500 block font-medium">
                  Coba Ulang: {prov.retry_count}
                </span>
              )}
            </div>
          );
        }
        return (
          <Badge variant="outline" className="text-muted-foreground border-border text-xs">
            {prov.bfass_status || 'Belum Terhubung'}
          </Badge>
        );
      },
    },
    {
      key: 'created_at',
      header: 'Tanggal Dibuat',
      sortable: true,
      render: (prov) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(prov.created_at || new Date().toISOString())}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      className: 'whitespace-nowrap min-w-[170px]',
      render: (prov) => {
        const primaryTask = prov.tasks?.[0];
        const assignedTeamName = prov.assigned_team || primaryTask?.assigned_team;
        const isAssigned = assignedTeamName && assignedTeamName !== 'Belum Ditugaskan';
        const taskStatus = String(primaryTask?.status || '').toLowerCase();
        const canModifyTaskAssignment =
          !primaryTask ||
          (['pending', 'unassigned', 'assigned'].includes(taskStatus) &&
            !primaryTask.departed_at &&
            !primaryTask.arrived_at &&
            !primaryTask.started_at);

        return (
          <div className="flex items-center justify-end gap-2">
            {primaryTask?.id && ['qa_review', 'admin_approval'].includes(String(prov.lifecycle_stage || '')) && (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setReviewModalTaskId(primaryTask.id);
                }}
                className="h-8 text-xs font-bold px-2.5 bg-primary hover:bg-primary/90 text-primary-foreground flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Tinjau / Approval</span>
              </Button>
            )}
            {canAssign && canModifyTaskAssignment && (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenQuickAssign(prov);
                }}
                className={`h-8 text-xs font-bold px-3 transition-colors ${
                  !isAssigned
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                    : 'border border-border bg-card hover:bg-accent text-foreground'
                }`}
              >
                {isAssigned ? 'Ganti Tim' : 'Tugaskan'}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/psb/${prov.id}`);
              }}
              className="h-8 text-xs font-semibold px-2.5 border-border bg-card hover:bg-accent text-foreground flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Detail</span>
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Page Header (hanya ditampilkan jika bukan embedded di dalam tab Hub) */}
      {!isEmbedded && (
        <PageHeader
          title="Manajemen Pemasangan (PSB)"
          description="Kelola akun sinkronisasi kredensial BFASS dan server konfigurasi jaringan pelanggan."
          breadcrumbs={[
            { label: 'Dasbor', onClick: () => navigate('/dashboard') },
            { label: 'Operasional' },
            { label: 'Pemasangan (PSB)' },
          ]}
          actions={
            canCreate && (
              <Button
                onClick={() => navigate('/psb/create')}
                className="font-medium px-4 h-9 shadow-sm"
              >
                <Plus className="w-4 h-4 mr-2" />
                Provisi Pengajuan Baru
              </Button>
            )
          }
        />
      )}

      {/* KPI Stat Cards */}
      <StatCards items={statItems} columns={4} isLoading={isLoading} />

      {/* Filter Bar */}
      <FilterBar
        searchQuery={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        searchPlaceholder="Cari no. provisi, sub ID, nama pelanggan, ODP..."
        onReset={handleResetFilters}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isRefetching}
              className="text-xs h-9 border-border bg-card text-foreground"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isRefetching ? 'animate-spin' : ''}`} />
              Muat Ulang
            </Button>
            {isEmbedded && canCreate && (
              <Button
                onClick={() => navigate('/psb/create')}
                size="sm"
                className="text-xs h-9 px-3"
              >
                <Plus className="w-3.5 h-3.5 mr-1.5" />
                Provisi Baru
              </Button>
            )}
          </div>
        }
      >
        {/* Status Provisi Select */}
        <div className="w-44">
          <Select
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="text-xs h-9 bg-background border-border text-foreground">
              <SelectValue placeholder="Status Provisi" />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border text-popover-foreground">
              <SelectItem value="all">Semua Status Provisi</SelectItem>
              <SelectItem value="pending">Menunggu</SelectItem>
              <SelectItem value="processing">Diproses</SelectItem>
              <SelectItem value="success">Berhasil</SelectItem>
              <SelectItem value="failed">Gagal</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Status BFASS Select */}
        <div className="w-44">
          <Select
            value={bfassStatusFilter}
            onValueChange={(val) => {
              setBfassStatusFilter(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="text-xs h-9 bg-background border-border text-foreground">
              <SelectValue placeholder="Status BFASS" />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border text-popover-foreground">
              <SelectItem value="all">Semua Status BFASS</SelectItem>
              <SelectItem value="active">BFASS Tersinkron</SelectItem>
              <SelectItem value="pending">BFASS Menunggu</SelectItem>
              <SelectItem value="failed">BFASS Gagal</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FilterBar>

      {/* Data Table */}
      <DataTable
        data={provisioningsList}
        columns={columns}
        keyExtractor={(row) => row.id}
        isLoading={isLoading}
        error={error instanceof Error ? error.message : null}
        onReload={refetch}
        pagination={{
          currentPage: metaData.current_page || page,
          totalPages: metaData.last_page || 1,
          totalItems: metaData.total || 0,
          perPage: 10,
          onPageChange: (newPage) => setPage(newPage),
        }}
        sortColumn="provisioning_number"
        sortDirection={sortOrder}
        onSort={(col) => {
          setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        }}
        emptyTitle="Belum Ada Data Provisi"
        emptyDescription="Klik 'Provisi Pengajuan Baru' untuk menghubungkan pengajuan ke router BFASS."
      />

      {/* Modal Quick Assign (Tugaskan Tim Teknisi) */}
      <Dialog open={quickAssignOpen} onOpenChange={setQuickAssignOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl border-border bg-card text-card-foreground shadow-2xl">
          <form onSubmit={handleQuickAssignSubmit}>
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-primary" />
                <span>Tugaskan Tim Teknisi PSB</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Tentukan tim teknisi lapangan untuk nomor provisi{' '}
                <strong className="text-foreground font-mono">{targetProv?.provisioning_number}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-foreground">Metode Penugasan</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignMode('auto')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      assignMode === 'auto'
                        ? 'border-primary bg-primary/10 text-primary font-bold'
                        : 'border-border bg-card hover:bg-accent text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>Round Robin</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Otomatis gilir ke tim yang siap & hadir.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAssignMode('manual')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      assignMode === 'manual'
                        ? 'border-primary bg-primary/10 text-primary font-bold'
                        : 'border-border bg-card hover:bg-accent text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      <span>Pilih Manual</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Tentukan tim teknisi secara spesifik.
                    </p>
                  </button>
                </div>
              </div>

              {assignMode === 'manual' && (
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">Pilih Tim Teknisi *</label>
                  <Select
                    value={selectedAssignTeamId}
                    onValueChange={setSelectedAssignTeamId}
                  >
                    <SelectTrigger className="h-9 text-xs border-border bg-background">
                      <SelectValue placeholder="Pilih Tim Teknisi..." />
                    </SelectTrigger>
                    <SelectContent className="bg-popover border-border text-popover-foreground">
                      {teams.map((t: any) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-semibold text-foreground">Catatan Tambahan (Opsional)</label>
                <textarea
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Instruksi khusus untuk teknisi di lokasi..."
                  rows={3}
                  className="w-full text-xs p-2.5 rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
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
                className="text-xs font-semibold"
              >
                {quickAssignMutation.isPending ? 'Menyimpan...' : 'Simpan Penugasan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Tinjauan QA / Approval BAST PSB */}
      {reviewModalTaskId !== null && (
        <UnifiedTicketDetailModal
          open={reviewModalTaskId !== null}
          onOpenChange={(open) => {
            if (!open) {
              setReviewModalTaskId(null);
              refetch();
              queryClient.invalidateQueries({ queryKey: ['provisioningStats'] });
            }
          }}
          ticketType="psb"
          ticketId={reviewModalTaskId}
        />
      )}
    </div>
  );
};

export default ProvisioningManagement;
