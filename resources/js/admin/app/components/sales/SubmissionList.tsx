import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Eye,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Wifi,
  Phone,
  Trash2,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';

import { PageHeader } from '../../../../shared/ui/PageHeader';
import { StatCards, StatItem } from '../../../../shared/ui/StatCards';
import { FilterBar } from '../../../../shared/ui/FilterBar';
import { DataTable, ColumnDef } from '../../../../shared/ui/DataTable';
import { StatusBadge } from '../../../../shared/ui/StatusBadge';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { apiClient } from '../../lib/api';
import { reportService } from '../../lib/reportService';
import { submissionToFrontend } from '../../lib/mappers';
import { useDebounce } from '../../hooks/useDebounce';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../lib/formatters';

export const SubmissionList: React.FC = () => {
  const navigate = useNavigate();
  const { can } = useAuth();

  const canCreate = can('submissions.create');
  const canDelete = can('submissions.delete');

  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 400);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const handleDelete = async (id: number | string, subNumber: string) => {
    const isConfirmed = window.confirm(`Yakin ingin menghapus pengajuan ${subNumber || `#${id}`}?`);
    if (!isConfirmed) return;

    try {
      await apiClient.delete(`/submissions/${id}`);
      toast.success('Pengajuan berhasil dihapus!');
      refetch();
    } catch (error: any) {
      if (error?.status === 403) {
        toast.error('Akses Ditolak: Anda tidak memiliki izin untuk menghapus pengajuan.');
      } else {
        toast.error('Terjadi kesalahan saat menghapus pengajuan.');
      }
    }
  };

  const handleExportExcel = async () => {
    try {
      setIsExportingExcel(true);
      toast.info('Menyiapkan file ekspor pengajuan...');
      await reportService.exportSalesToExcel({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      toast.success('Laporan pengajuan berhasil diekspor ke Excel!');
    } catch (err: any) {
      toast.error('Gagal mengekspor data pengajuan.');
    } finally {
      setIsExportingExcel(false);
    }
  };

  // Query submissions with pagination and backend parameters
  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: [
      'salesSubmissions',
      'list',
      { page, status: statusFilter, search: debouncedSearch, dateFrom, dateTo, sortOrder },
    ],
    queryFn: async () => {
      let url = `/submissions?page=${page}&per_page=10`;
      if (statusFilter && statusFilter !== 'all') {
        url += `&status=${statusFilter}`;
      }
      if (debouncedSearch) {
        url += `&search=${encodeURIComponent(debouncedSearch)}`;
      }
      if (dateFrom) {
        url += `&date_from=${dateFrom}`;
      }
      if (dateTo) {
        url += `&date_to=${dateTo}`;
      }
      if (sortOrder) {
        url += `&sort_order=${sortOrder}`;
      }

      const response = await apiClient.get<any>(url);
      const rawItems = response.data || response.items || (Array.isArray(response) ? response : []);
      const mapped = rawItems.map((item: any) => submissionToFrontend(item));
      return {
        submissions: mapped,
        meta: response.meta || { current_page: 1, last_page: 1, total: mapped.length },
      };
    },
  });

  const submissions = data?.submissions || [];
  const metaData = data?.meta || { current_page: 1, last_page: 1, total: 0 };

  const pendingCount = submissions.filter(
    (s: any) => s.status === 'pending' || s.status === 'pending_validation' || s.status === 'in_review'
  ).length;
  const approvedCount = submissions.filter(
    (s: any) => s.status === 'approved' || s.status === 'completed' || s.status === 'provisioned'
  ).length;
  const rejectedCount = submissions.filter(
    (s: any) => s.status === 'rejected' || s.status === 'need_info'
  ).length;

  const statItems: StatItem[] = [
    {
      id: 'total',
      title: 'Total Pengajuan',
      value: metaData.total || submissions.length,
      subtitle: 'Semua berkas masuk',
      icon: FileText,
      variant: 'default',
    },
    {
      id: 'pending',
      title: 'Menunggu Validasi',
      value: pendingCount,
      subtitle: 'Perlu pemeriksaan admin',
      icon: Clock,
      variant: 'warning',
    },
    {
      id: 'approved',
      title: 'Disetujui',
      value: approvedCount,
      subtitle: 'Siap instalasi / aktif',
      icon: CheckCircle2,
      variant: 'success',
    },
    {
      id: 'rejected',
      title: 'Ditolak / Revisi',
      value: rejectedCount,
      subtitle: 'Perlu informasi tambahan',
      icon: XCircle,
      variant: 'danger',
    },
  ];

  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const columns: ColumnDef<any>[] = [
    {
      key: 'submission_number',
      header: 'No. Pengajuan',
      sortable: true,
      render: (sub) => (
        <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
          {sub.submissionNumber}
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Nama Calon Pelanggan',
      render: (sub) => (
        <div className="space-y-0.5 max-w-[200px]">
          <p className="font-semibold text-xs text-foreground truncate" title={sub.customer?.name}>
            {sub.customer?.name || '-'}
          </p>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 font-mono">
            <Phone className="w-3 h-3 text-muted-foreground" />
            +62{sub.customer?.phone || '-'}
            {sub.customer?.whatsapp && (
              <span className="text-emerald-600 font-semibold text-[10px] bg-emerald-500/10 px-1 rounded">
                WA
              </span>
            )}
          </p>
        </div>
      ),
    },
    {
      key: 'nik',
      header: 'NIK KTP',
      render: (sub) => (
        <span className="font-mono text-xs text-muted-foreground">
          {sub.customer?.ktp ? `${sub.customer.ktp.slice(0, 6)}**********` : '-'}
        </span>
      ),
    },
    {
      key: 'package',
      header: 'Pilihan Paket',
      render: (sub) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-xs text-foreground flex items-center gap-1">
            <Wifi className="w-3.5 h-3.5 text-primary" />
            <span>{sub.package?.name || 'Paket Internet'}</span>
          </div>
          {sub.package?.speed && (
            <div className="text-[11px] text-muted-foreground font-mono">
              {sub.package.speed}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status Pengajuan',
      render: (sub) => {
        const st = String(sub.status || '').toLowerCase();
        let variant: 'default' | 'success' | 'warning' | 'danger' | 'info' = 'default';
        let label = sub.status;
        if (st === 'approved' || st === 'completed' || st === 'provisioned') {
          variant = 'success';
          label = 'Disetujui';
        } else if (st === 'pending' || st === 'pending_validation' || st === 'in_review') {
          variant = 'warning';
          label = 'Menunggu Validasi';
        } else if (st === 'rejected' || st === 'need_info') {
          variant = 'danger';
          label = st === 'rejected' ? 'Ditolak' : 'Butuh Info';
        }
        return <StatusBadge status={st} label={label} variant={variant} />;
      },
    },
    {
      key: 'created_at',
      header: 'Tanggal Dibuat',
      sortable: true,
      render: (sub) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(sub.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (sub) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/submissions/${sub.id}`)}
            className="h-8 text-xs font-semibold px-2.5"
          >
            <Eye className="w-3.5 h-3.5 mr-1 text-primary" />
            Detail
          </Button>

          {canDelete && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleDelete(sub.id, sub.submissionNumber)}
              className="h-8 text-xs text-destructive border-destructive/30 hover:bg-destructive/10 px-2"
              title="Hapus Pengajuan"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <PageHeader
        title="Daftar Pengajuan PSB"
        description="Pantau dan kelola pengajuan pendaftaran pelanggan baru dari Sales PWA maupun formulir Walk-in."
        breadcrumbs={[
          { label: 'Dasbor', onClick: () => navigate('/dashboard') },
          { label: 'Pelanggan', onClick: () => navigate('/customers') },
          { label: 'Pengajuan PSB' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              disabled={isExportingExcel}
              className="text-xs h-9 border-border bg-card text-foreground"
            >
              {isExportingExcel ? (
                <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 mr-1.5" />
              )}
              Ekspor Excel
            </Button>

            {canCreate && (
              <Button
                onClick={() => navigate('/submissions/new')}
                className="text-xs h-9 font-semibold"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Tambah Pengajuan
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Stats Cards */}
      <StatCards items={statItems} columns={4} isLoading={isLoading} />

      {/* Filter Bar */}
      <FilterBar
        searchQuery={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        searchPlaceholder="Cari nomor pengajuan, nama pelanggan, KTP, atau telepon..."
        onReset={handleResetFilters}
        actions={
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
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="w-36 text-xs h-9 border-border bg-background"
            title="Dari Tanggal"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="w-36 text-xs h-9 border-border bg-background"
            title="Sampai Tanggal"
          />

          <div className="w-40">
            <Select value={statusFilter} onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}>
              <SelectTrigger className="h-9 text-xs border-border bg-background">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="pending">Menunggu Validasi</SelectItem>
                <SelectItem value="approved">Disetujui</SelectItem>
                <SelectItem value="rejected">Ditolak</SelectItem>
                <SelectItem value="need_info">Butuh Info</SelectItem>
                <SelectItem value="completed">Selesai</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </FilterBar>

      {/* Data Table */}
      <DataTable
        data={submissions}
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
        sortColumn="submission_number"
        sortDirection={sortOrder}
        onSort={() => {
          setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        }}
        emptyTitle="Belum Ada Pengajuan Ditemukan"
        emptyDescription="Coba sesuaikan kata kunci pencarian atau filter status yang Anda pilih."
      />
    </div>
  );
};

export default SubmissionList;
