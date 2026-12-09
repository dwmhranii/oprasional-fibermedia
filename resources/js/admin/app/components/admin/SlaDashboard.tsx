import React, { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../lib/api';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileX,
  ServerCrash,
  Eye,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { PageHeader, StatCards, FilterBar, DataTable, StatusBadge, ColumnDef } from '@shared/ui';
import { formatDateTime } from '@shared/lib/formatters';
import { useAuth } from '../../context/AuthContext';

export const SlaDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { can, isSuperadmin } = useAuth();
  const canViewSla = isSuperadmin || can('view_sla') || can('kpi.view');

  // Filters state
  const [breachType, setBreachType] = useState<string>('all');
  const [resolved, setResolved] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // 1. Fetch SLA Summary
  const {
    data: summaryData,
    isLoading: isSummaryLoading,
    refetch: refetchSummary,
  } = useQuery({
    queryKey: ['sla', 'summary'],
    queryFn: async () => {
      const response = await apiClient.get<any>('/sla-breaches/summary');
      return response.data;
    },
    enabled: canViewSla,
  });

  // 2. Fetch Paginated List
  const {
    data: listData,
    isLoading: isListLoading,
    isFetching: isListFetching,
    error: listError,
    refetch: refetchList,
  } = useQuery({
    queryKey: ['sla', 'list', { breachType, resolved, startDate, endDate, page }],
    queryFn: async () => {
      let url = `/sla-breaches?page=${page}`;
      const params = new URLSearchParams();
      if (breachType !== 'all') params.append('breach_type', breachType);
      if (resolved !== 'all') params.append('resolved', resolved);
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      if (params.toString()) url += `&${params.toString()}`;

      const response = await apiClient.get<any>(url);
      return response.data;
    },
    placeholderData: keepPreviousData,
    enabled: canViewSla,
  });

  const handleResetFilters = () => {
    setBreachType('all');
    setResolved('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const getBreachTypeBadge = (type: string) => {
    switch (type) {
      case 'pending_validation':
        return (
          <Badge variant="outline" className="text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20 text-xs">
            <FileX className="w-3 h-3 mr-1" /> Validasi Terlambat
          </Badge>
        );
      case 'provisioning_failure':
        return (
          <Badge variant="outline" className="text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20 text-xs">
            <ServerCrash className="w-3 h-3 mr-1" /> Gagal Provisioning
          </Badge>
        );
      case 'delayed_installation':
        return (
          <Badge variant="outline" className="text-orange-600 dark:text-orange-400 bg-orange-500/10 border-orange-500/20 text-xs">
            <Clock className="w-3 h-3 mr-1" /> Instalasi Terlambat
          </Badge>
        );
      default:
        return <Badge variant="outline" className="text-xs">{type}</Badge>;
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'id',
      header: 'ID',
      sortable: true,
      render: (breach) => (
        <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
          #{breach.id}
        </span>
      ),
    },
    {
      key: 'breach_type',
      header: 'Tipe Pelanggaran',
      render: (breach) => getBreachTypeBadge(breach.breach_type),
    },
    {
      key: 'status',
      header: 'Status Resolusi',
      render: (breach) =>
        breach.resolved_at ? (
          <StatusBadge status="completed" label="Selesai" />
        ) : (
          <StatusBadge status="rejected" label="Belum Selesai" />
        ),
    },
    {
      key: 'detected_at',
      header: 'Waktu Deteksi',
      render: (breach) => (
        <span className="text-xs text-muted-foreground font-mono">
          {breach.detected_at ? formatDateTime(breach.detected_at) : '-'}
        </span>
      ),
    },
    {
      key: 'resolved_at',
      header: 'Waktu Penyelesaian',
      render: (breach) => (
        <span className="text-xs text-muted-foreground font-mono">
          {breach.resolved_at ? (
            formatDateTime(breach.resolved_at)
          ) : (
            <span className="text-destructive font-semibold italic text-xs">Menunggu Penanganan</span>
          )}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (breach) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(`/admin/sla-breaches/${breach.id}`)}
          className="text-xs h-7"
        >
          <Eye className="w-3.5 h-3.5 mr-1" /> Detail
        </Button>
      ),
    },
  ];

  const statItems = [
    {
      title: 'Pelanggaran Terbuka',
      value: summaryData?.open_count || 0,
      description: 'Perlu penanganan segera',
      icon: AlertTriangle,
      variant: 'danger' as const,
    },
    {
      title: 'Selesai Ditangani',
      value: summaryData?.resolved_count || 0,
      description: 'Telah diselesaikan',
      icon: CheckCircle2,
      variant: 'success' as const,
    },
    {
      title: 'Validasi Terlambat',
      value: summaryData?.pending_validation_count || 0,
      description: 'Tahap verifikasi pengajuan',
      icon: FileX,
      variant: 'warning' as const,
    },
    {
      title: 'Gagal Provisioning',
      value: summaryData?.provisioning_failure_count || 0,
      description: 'Kendala sinkron OLT / BRAS',
      icon: ServerCrash,
      variant: 'danger' as const,
    },
    {
      title: 'Instalasi Terlambat',
      value: summaryData?.delayed_installation_count || 0,
      description: 'Pemasangan lapangan terhambat',
      icon: Clock,
      variant: 'warning' as const,
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Pemantauan SLA"
        description="Pantau pelanggaran Service Level Agreement (SLA) pada setiap tahapan operasional."
        breadcrumb={[
          { label: 'Admin', href: '#' },
          { label: 'Pemantauan SLA' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchSummary();
              refetchList();
            }}
            disabled={isSummaryLoading || isListFetching}
            className="text-xs font-semibold h-9 px-3"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isListFetching ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
        }
      />

      {/* SLA Summary Section */}
      <StatCards isLoading={isSummaryLoading} columns={5} items={statItems} />

      {/* Filter Bar */}
      <FilterBar
        onReset={handleResetFilters}
        searchPlaceholder="Filter matriks SLA..."
      >
        <Select value={breachType} onValueChange={(val) => { setBreachType(val); setPage(1); }}>
          <SelectTrigger className="w-44 text-xs h-9">
            <SelectValue placeholder="Tipe Pelanggaran" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tipe</SelectItem>
            <SelectItem value="pending_validation">Validasi Terlambat</SelectItem>
            <SelectItem value="provisioning_failure">Gagal Provisioning</SelectItem>
            <SelectItem value="delayed_installation">Instalasi Terlambat</SelectItem>
          </SelectContent>
        </Select>

        <Select value={resolved} onValueChange={(val) => { setResolved(val); setPage(1); }}>
          <SelectTrigger className="w-40 text-xs h-9">
            <SelectValue placeholder="Status Resolusi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            <SelectItem value="false">Belum Selesai</SelectItem>
            <SelectItem value="true">Selesai</SelectItem>
          </SelectContent>
        </Select>

        <Input
          type="date"
          value={startDate}
          onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
          className="w-36 text-xs h-9"
          title="Tanggal Mulai Deteksi"
        />

        <Input
          type="date"
          value={endDate}
          onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
          className="w-36 text-xs h-9"
          title="Tanggal Akhir Deteksi"
        />
      </FilterBar>

      {/* Data Table */}
      <DataTable
        data={listData?.data || []}
        columns={columns}
        keyExtractor={(row) => row.id}
        isLoading={isListLoading}
        error={listError instanceof Error ? listError.message : null}
        onReload={() => refetchList()}
        pagination={
          listData && listData.last_page > 1
            ? {
                currentPage: listData.current_page || 1,
                totalPages: listData.last_page || 1,
                totalItems: listData.total || 0,
                perPage: listData.per_page || 15,
                onPageChange: (newPage) => setPage(newPage),
              }
            : undefined
        }
        emptyTitle="Tidak Ada Pelanggaran SLA"
        emptyDescription="Semua tahapan operasional berjalan sesuai dengan standar batas waktu."
      />
    </div>
  );
};

export default SlaDashboard;
