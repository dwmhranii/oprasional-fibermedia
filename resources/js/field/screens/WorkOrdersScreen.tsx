import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { WorkOrderDetailModal } from './WorkOrderDetailModal';
import { LiveFieldMap } from '../components/LiveFieldMap';
import {
  isQaClosedOrApproved,
  isQaSubmitted,
  isQaExpiredTicket,
  isNeedsQaReview,
  isQaValidatedDone,
  WorkOrderFilterKey,
} from '../utils/qaStatus';
import {
  FilterBar,
  TicketCard,
  EmptyState,
  Button,
} from '../design-system';
import { Map, List, Radio } from 'lucide-react';

interface WorkOrdersScreenProps {
  initialViewMode?: 'list' | 'map';
  initialFilter?: WorkOrderFilterKey;
}

export const WorkOrdersScreen: React.FC<WorkOrdersScreenProps> = ({
  initialViewMode = 'list',
  initialFilter,
}) => {
  const { currentUser, workOrders, acceptTicket } = useApp();

  const isQa = currentUser.role === 'qa';
  const [activeFilter, setActiveFilter] = useState<WorkOrderFilterKey>(
    initialFilter ?? (isQa ? 'needs_review' : 'active')
  );
  const [viewMode, setViewMode] = useState<'list' | 'map'>(initialViewMode);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTicketId, setSelectedTicketId] = useState<number | string | null>(null);

  useEffect(() => {
    if (initialViewMode) {
      setViewMode(initialViewMode);
    }
  }, [initialViewMode]);

  useEffect(() => {
    if (initialFilter) {
      setActiveFilter(initialFilter);
    }
  }, [initialFilter]);

  // Technicians only see Work Orders assigned to their team; QA sees all Work Orders
  const myTeamWorkOrders = workOrders.filter((wo) =>
    currentUser.role === 'teknisi'
      ? Number(wo.assigned_team_id) === Number(currentUser.team_id) ||
        (wo.assigned_team && currentUser.team_name && wo.assigned_team.toLowerCase() === currentUser.team_name.toLowerCase()) ||
        (wo.assigned_team_name && currentUser.team_name && wo.assigned_team_name.toLowerCase() === currentUser.team_name.toLowerCase())
      : true
  );

  const pendingQaCount = myTeamWorkOrders.filter(isNeedsQaReview).length;
  const qaExpiredCount = myTeamWorkOrders.filter(isQaExpiredTicket).length;
  const qaSubmittedCount = myTeamWorkOrders.filter((w) => isQaSubmitted(w) && !isQaClosedOrApproved(w)).length;
  const inProgressOnlyCount = myTeamWorkOrders.filter(
    (w) => !isQaClosedOrApproved(w) && !isNeedsQaReview(w) && !isQaExpiredTicket(w) && !isQaSubmitted(w)
  ).length;
  const activeCount = myTeamWorkOrders.filter((w) => !isQaClosedOrApproved(w)).length;
  const psbCount = myTeamWorkOrders.filter((w) => w.type === 'psb').length;
  const complaintCount = myTeamWorkOrders.filter((w) => w.type === 'complaint').length;
  const doneCount = myTeamWorkOrders.filter(isQaClosedOrApproved).length;

  // Filtered tickets
  const filteredTickets = myTeamWorkOrders.filter((wo) => {
    if (activeFilter === 'needs_review') {
      if (isQa) {
        if (!isNeedsQaReview(wo)) return false;
      } else {
        if (!isNeedsQaReview(wo) && !isQaExpiredTicket(wo) && !isQaSubmitted(wo)) return false;
        if (isQaClosedOrApproved(wo)) return false;
      }
    } else if (activeFilter === 'expired') {
      if (!isQaExpiredTicket(wo)) return false;
    } else if (activeFilter === 'submitted') {
      if (!isQaSubmitted(wo) || isQaClosedOrApproved(wo)) return false;
    } else if (activeFilter === 'active') {
      if (isQa) {
        if (isQaClosedOrApproved(wo) || isNeedsQaReview(wo) || isQaExpiredTicket(wo) || isQaSubmitted(wo)) return false;
      } else {
        if (isQaClosedOrApproved(wo)) return false;
      }
    } else if (activeFilter === 'assigned') {
      if (wo.status !== 'assigned') return false;
    } else if (activeFilter === 'psb') {
      if (wo.type !== 'psb') return false;
    } else if (activeFilter === 'complaint') {
      if (wo.type !== 'complaint') return false;
    } else if (activeFilter === 'done') {
      if (!isQaClosedOrApproved(wo)) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        wo.ticket_number.toLowerCase().includes(q) ||
        wo.customer_name.toLowerCase().includes(q) ||
        wo.address.toLowerCase().includes(q) ||
        wo.odp_name.toLowerCase().includes(q);
      if (!match) return false;
    }

    return true;
  });

  // Always get fresh ticket state from context
  const selectedTicket = selectedTicketId
    ? workOrders.find(
        (w) =>
          w.id === selectedTicketId ||
          String(w.id) === String(selectedTicketId) ||
          String((w as any).raw_id) === String(selectedTicketId)
      ) || null
    : null;

  return (
    <div className="space-y-3.5 pb-24">
      {/* Header & Map/List Toggle using Design System Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-extrabold text-content-primary tracking-tight">
            {isQa ? 'Antrean Validasi Mutu (QA/PIC)' : `Work Order ${currentUser.team_name || 'Tim'}`}
          </h1>
          <p className="text-xs text-content-muted">
            {isQa ? 'Periksa bukti teknis dan validasi pekerjaan sebelum diselesaikan Admin' : 'Daftar tugas penanganan tiket lapangan'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={viewMode === 'list' ? 'primary' : 'secondary'}
            leftIcon={<List className="w-3.5 h-3.5" />}
            onClick={() => setViewMode('list')}
          >
            Daftar
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'map' ? 'primary' : 'secondary'}
            leftIcon={<Map className="w-3.5 h-3.5" />}
            onClick={() => setViewMode('map')}
          >
            Peta ODP
          </Button>
        </div>
      </div>

      {/* Map View Mode */}
      {viewMode === 'map' && (
        <div className="space-y-3">
          <LiveFieldMap onSelectTicket={(t) => setSelectedTicketId(t.id)} />
        </div>
      )}

      {/* Search and Filter using Reusable FilterBar Organism */}
      <FilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Cari nomor WO, nama pelanggan, alamat, atau kode ODP..."
        tabs={
          isQa
            ? [
                { id: 'needs_review', label: 'Tinjauan QA (15m)', count: pendingQaCount },
                { id: 'expired', label: 'Terlewat (>15m)', count: qaExpiredCount },
                { id: 'submitted', label: 'Approval Admin', count: qaSubmittedCount },
                { id: 'active', label: 'Dikerjakan Tim', count: inProgressOnlyCount },
                { id: 'done', label: 'Selesai Resmi', count: doneCount },
                { id: 'all', label: 'Semua', count: myTeamWorkOrders.length },
              ]
            : [
                { id: 'active', label: 'Aktif & Rework', count: activeCount },
                ...(pendingQaCount + qaExpiredCount + qaSubmittedCount > 0
                  ? [{ id: 'needs_review', label: 'Validasi QA/Admin', count: pendingQaCount + qaExpiredCount + qaSubmittedCount }]
                  : []),
                { id: 'psb', label: 'PSB', count: psbCount },
                { id: 'complaint', label: 'Gangguan', count: complaintCount },
                { id: 'done', label: 'Selesai Resmi', count: doneCount },
                { id: 'all', label: 'Semua', count: myTeamWorkOrders.length },
              ]
        }
        activeTabId={activeFilter}
        onTabChange={(id) => setActiveFilter(id as any)}
      />

      {/* Ticket List Cards using Reusable TicketCard & EmptyState */}
      <div className="space-y-3">
        {filteredTickets.length === 0 ? (
          <EmptyState
            icon={<Radio className="w-5 h-5" />}
            title="Tidak Ada Tugas pada Filter Ini"
            description="Pilih tab filter lain atau bersihkan kata kunci pencarian Anda."
            actionLabel="Tampilkan Semua Tugas"
            onAction={() => {
              setActiveFilter('all');
              setSearchQuery('');
            }}
          />
        ) : (
          filteredTickets.map((ticket) => (
            <TicketCard
              key={ticket.id}
              workOrder={ticket}
              density="comfortable"
              onSelect={(wo) => setSelectedTicketId(wo.id)}
              onAccept={(wo) => acceptTicket(wo.id)}
            />
          ))
        )}
      </div>

      {/* Selected Work Order Modal */}
      {selectedTicket && (
        <WorkOrderDetailModal
          workOrder={selectedTicket}
          isOpen={!!selectedTicket}
          onClose={() => setSelectedTicketId(null)}
        />
      )}
    </div>
  );
};
