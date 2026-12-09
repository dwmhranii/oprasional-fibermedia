import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MessageSquareWarning,
  Plus,
  Clock,
  Wrench,
  AlertTriangle,
  RefreshCw,
  Layers,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { Button } from '../ui/button';
import { PageHeader } from '../../../../shared/ui/PageHeader';
import { StatCards, StatItem } from '../../../../shared/ui/StatCards';
import { LIFECYCLE_TAB_LABELS, ACTIONS } from '../../../../shared/i18n/id';
import { useAdminComplaints, useComplaintStats } from '../../hooks/useComplaints';
import { ComplaintFilterBar } from './ComplaintFilterBar';
import { ComplaintList } from './ComplaintList';
import type { ComplaintFilters, TicketLifecycleStage } from '../../types/complaint';

type ComplaintTabKey = 'all' | TicketLifecycleStage;

export const ComplaintDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<ComplaintTabKey>(() => {
    const tabParam = searchParams.get('lifecycle_stage') || searchParams.get('filter') || searchParams.get('status');
    if (tabParam === 'unassigned') return 'unassigned';
    if (tabParam === 'review') return 'admin_approval';
    if (tabParam && ['in_progress', 'pending_customer', 'qa_review', 'admin_approval', 'completed', 'cancelled'].includes(tabParam)) {
      return tabParam as ComplaintTabKey;
    }
    return 'all';
  });

  const [filters, setFilters] = useState<ComplaintFilters>(() => {
    const status = searchParams.get('status') || undefined;
    const period = searchParams.get('period') || undefined;
    const filterParam = searchParams.get('filter');
    const lifecycleStage = filterParam === 'review' ? 'admin_approval' : (filterParam === 'unassigned' ? 'unassigned' : undefined);
    const type = filterParam === 'massal' ? 'mass' : undefined;
    return {
      page: 1,
      per_page: 10,
      status: filterParam ? undefined : status,
      lifecycle_stage: lifecycleStage,
      type,
      period,
    };
  });

  useEffect(() => {
    const status = searchParams.get('status') || undefined;
    const period = searchParams.get('period') || undefined;
    const filterParam = searchParams.get('filter');
    const lifecycleStage =
      filterParam === 'review'
        ? 'admin_approval'
        : filterParam === 'unassigned'
        ? 'unassigned'
        : undefined;

    if (lifecycleStage) {
      setActiveTab(lifecycleStage);
    } else if (status === 'open') {
      setActiveTab('unassigned');
    } else if (!filterParam && !status) {
      setActiveTab('all');
    }

    setFilters((prev) => ({
      ...prev,
      status: filterParam ? undefined : status,
      lifecycle_stage: lifecycleStage,
      type: filterParam === 'massal' ? 'mass' : prev.type,
      period,
      page: 1,
    }));
  }, [searchParams]);

  const { data: statsData, isLoading: isLoadingStats } = useComplaintStats();
  const { data: complaintsData, isLoading: isLoadingList, refetch, isFetching } = useAdminComplaints(filters);

  const stats = statsData || {
    total: 0,
    unassigned: 0,
    open: 0,
    assigned: 0,
    in_progress: 0,
    pending_customer: 0,
    qa_review: 0,
    admin_approval: 0,
    completed: 0,
    cancelled: 0,
    resolved: 0,
    resolved_today: 0,
    closed: 0,
    sla_breached: 0,
    avg_resolve_hours: 0,
  };

  const handleTabSelect = (tab: ComplaintTabKey) => {
    setActiveTab(tab);
    setFilters((prev) => ({
      ...prev,
      lifecycle_stage: tab === 'all' ? undefined : tab,
      status: undefined,
      sla_breached: undefined,
      is_sla_breached: undefined,
      page: 1,
    }));
  };

  const handleBreachedCardClick = () => {
    setActiveTab('all');
    setFilters((prev) => ({
      ...prev,
      lifecycle_stage: undefined,
      status: undefined,
      sla_breached: true,
      is_sla_breached: true,
      page: 1,
    }));
  };

  const statItems: StatItem[] = [
    {
      id: 'total',
      title: 'Semua Tiket',
      value: stats.total,
      subtitle: 'Total pengaduan tercatat',
      icon: Layers,
      variant: 'primary',
      onClick: () => handleTabSelect('all'),
    },
    {
      id: 'unassigned',
      title: LIFECYCLE_TAB_LABELS.unassigned,
      value: stats.unassigned,
      subtitle: 'Menunggu penugasan tim',
      icon: Clock,
      variant: 'warning',
      onClick: () => handleTabSelect('unassigned'),
    },
    {
      id: 'active_work',
      title: 'Dikerjakan & Dijeda',
      value: stats.in_progress + stats.pending_customer,
      subtitle: `${stats.in_progress} aktif • ${stats.pending_customer} dijeda`,
      icon: Wrench,
      variant: 'info',
      onClick: () => handleTabSelect('in_progress'),
    },
    {
      id: 'qa_review',
      title: LIFECYCLE_TAB_LABELS.qa_review,
      value: stats.qa_review,
      subtitle: 'Tinjauan 1 (batas 15 mnt)',
      icon: ShieldCheck,
      variant: 'primary',
      onClick: () => handleTabSelect('qa_review'),
    },
    {
      id: 'admin_approval',
      title: LIFECYCLE_TAB_LABELS.admin_approval,
      value: stats.admin_approval,
      subtitle: 'Siap keputusan akhir Admin',
      icon: CheckCheck,
      variant: 'success',
      onClick: () => handleTabSelect('admin_approval'),
    },
    {
      id: 'sla_breached',
      title: 'SLA Terlampaui',
      value: stats.sla_breached,
      subtitle: 'Melewati batas target SLA',
      icon: AlertTriangle,
      variant: stats.sla_breached > 0 ? 'danger' : 'neutral',
      onClick: handleBreachedCardClick,
    },
  ];

  const lifecycleTabs: { key: ComplaintTabKey; label: string; count: number }[] = [
    { key: 'all', label: LIFECYCLE_TAB_LABELS.all, count: stats.total },
    { key: 'unassigned', label: LIFECYCLE_TAB_LABELS.unassigned, count: stats.unassigned },
    { key: 'in_progress', label: LIFECYCLE_TAB_LABELS.in_progress, count: stats.in_progress },
    { key: 'pending_customer', label: LIFECYCLE_TAB_LABELS.pending_customer, count: stats.pending_customer },
    { key: 'qa_review', label: LIFECYCLE_TAB_LABELS.qa_review, count: stats.qa_review },
    { key: 'admin_approval', label: LIFECYCLE_TAB_LABELS.admin_approval, count: stats.admin_approval },
    { key: 'completed', label: LIFECYCLE_TAB_LABELS.completed, count: stats.completed },
    { key: 'cancelled', label: LIFECYCLE_TAB_LABELS.cancelled, count: stats.cancelled },
  ];

  return (
    <div className="w-full space-y-5 pb-16">
      <PageHeader
        title="Manajemen Pengaduan Pelanggan"
        description="Pemisahan siklus hidup tiket dari penugasan, pengerjaan teknisi, Tinjauan 1 QA/PIC (15 menit), hingga Approval Admin."
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="text-xs h-9"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
              {ACTIONS.reload}
            </Button>

            <Button
              size="sm"
              onClick={() => navigate('/complaints/new')}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-9 shadow-xs"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Buat Tiket Baru
            </Button>
          </div>
        }
      />

      {/* KPI Stat Cards */}
      <StatCards items={statItems} columns={6} isLoading={isLoadingStats} className="mb-0!" />

      {/* 8 Tab Siklus Hidup Tiket */}
      <div className="bg-card p-2 rounded-2xl border border-border shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {lifecycleTabs.map((tab) => {
            const isActive = activeTab === tab.key && !filters.is_sla_breached;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabSelect(tab.key)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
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

      {/* Filter Bar (tanpa status ganda karena sudah dipisah per Tab) */}
      <ComplaintFilterBar
        filters={filters}
        hideStatus={true}
        onFilterChange={(newFilters) => setFilters({ ...newFilters, lifecycle_stage: activeTab === 'all' ? undefined : activeTab })}
      />

      {/* Data Table */}
      <ComplaintList
        complaints={complaintsData?.data || []}
        isLoading={isLoadingList}
        total={complaintsData?.total || 0}
        currentPage={filters.page || 1}
        perPage={filters.per_page || 10}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onRefresh={() => refetch()}
      />
    </div>
  );
};
