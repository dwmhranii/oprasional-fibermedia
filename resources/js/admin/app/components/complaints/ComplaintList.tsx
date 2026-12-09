import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { Button } from '../ui/button';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { ComplaintPriorityBadge } from './ComplaintPriorityBadge';
import { SlaCountdown } from './SlaCountdown';
import { ComplaintAssignModal } from './ComplaintAssignModal';
import { formatDate } from '../../lib/formatters';
import type { Complaint, ComplaintListItem } from '../../types/complaint';
import {
  Eye,
  UserCheck,
  Users,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Clock,
  AlertTriangle,
} from 'lucide-react';

interface ComplaintListProps {
  complaints: ComplaintListItem[];
  isLoading?: boolean;
  total?: number;
  currentPage?: number;
  perPage?: number;
  onPageChange?: (page: number) => void;
  onRefresh?: () => void;
}

export const ComplaintList: React.FC<ComplaintListProps> = ({
  complaints = [],
  isLoading = false,
  total = 0,
  currentPage = 1,
  perPage = 10,
  onPageChange,
  onRefresh,
}) => {
  const navigate = useNavigate();
  const [selectedComplaintForAssign, setSelectedComplaintForAssign] = useState<Complaint | null>(null);

  const totalPages = Math.ceil(total / perPage) || 1;

  if (isLoading) {
    return (
      <div className="bg-card rounded-xl border border-border p-12 text-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-3" />
        <p className="text-xs text-muted-foreground">Memuat data tiket pengaduan...</p>
      </div>
    );
  }

  if (complaints.length === 0) {
    return (
      <div className="bg-card rounded-xl border border-border p-12 text-center">
        <Inbox className="w-10 h-10 text-muted-foreground/50 mx-auto mb-3" />
        <h3 className="text-sm font-semibold text-foreground">Tidak ada tiket pengaduan</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Belum ada tiket pengaduan yang sesuai dengan kriteria tab atau filter saat ini.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border shadow-xs overflow-hidden">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="border-b border-border">
            <TableHead className="w-[140px] text-xs font-semibold text-muted-foreground">No. Tiket</TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">Pelanggan & Area</TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">Kendala</TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">Prioritas</TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
            <TableHead className="text-xs font-semibold text-muted-foreground">Target SLA</TableHead>
            <TableHead className="sticky right-0 z-20 bg-muted text-right text-xs font-semibold text-muted-foreground w-[140px] shadow-[-6px_0_10px_-4px_rgba(0,0,0,0.08)]">
              Aksi
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {complaints.map((item) => (
            <TableRow
              key={item.id}
              className="hover:bg-muted/40 transition-colors cursor-pointer group"
              onClick={() => navigate(`/complaints/${item.id}`)}
            >
              {/* Ticket Number & Date */}
              <TableCell className="font-medium text-xs">
                <div className="font-mono font-semibold text-primary group-hover:underline">
                  {item.ticket_number}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {formatDate(item.created_at)}
                </div>
                {(item.is_mass || item.category === 'mass_outage') && (
                  <div className="mt-1">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                      <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />
                      Massal ({item.affected_customers_count ?? 0} pelanggan)
                    </span>
                  </div>
                )}
              </TableCell>

              {/* Customer & Area */}
              <TableCell className="text-xs">
                <div className="font-semibold text-foreground truncate max-w-[160px]" title={item.customer_name}>
                  {item.customer_name}
                </div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  {item.customer_phone}
                </div>
                {item.area && (
                  <div className="text-[10px] text-muted-foreground mt-0.5 font-medium truncate max-w-[160px]" title={item.area}>
                    📍 {item.area}
                  </div>
                )}
              </TableCell>

              {/* Subject & Category */}
              <TableCell className="text-xs max-w-[160px]">
                <div className="truncate font-medium text-foreground" title={item.subject}>
                  {item.subject}
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {item.category}
                </div>
              </TableCell>

              {/* Priority */}
              <TableCell className="text-xs">
                <ComplaintPriorityBadge priority={item.priority} />
              </TableCell>

              {/* Status */}
              <TableCell className="text-xs">
                <ComplaintStatusBadge
                  status={item.status}
                  lifecycleStage={item.lifecycle_stage}
                  lifecycleLabel={item.lifecycle_label}
                  reviewStatus={item.review_status}
                  isQaExpired={item.is_qa_expired}
                  isAdminFinalized={item.is_admin_finalized}
                  isRework={item.is_rework}
                />
                {(item.assigned_team || item.assigned_to_name) && (
                  <div className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1 flex items-center gap-1 font-medium">
                    <Users className="w-3 h-3 text-indigo-500 shrink-0" />
                    <span className="truncate max-w-[110px]">{item.assigned_team || item.assigned_to_name}</span>
                  </div>
                )}
              </TableCell>

              {/* SLA Countdown */}
              <TableCell className="text-xs">
                <SlaCountdown
                  dueAt={item.sla_resolve_due_at}
                  isPaused={item.status === 'pending_customer' || Boolean(item.is_sla_paused)}
                  pauseReasonType={item.sla_pause_reason_type ?? (item.status === 'pending_customer' ? 'customer' : null)}
                  isBreached={item.is_sla_breached}
                  isAdminFinalized={Boolean(item.is_admin_finalized)}
                  isResolved={Boolean(item.is_admin_finalized)}
                  isCancelled={item.status === 'cancelled'}
                />
              </TableCell>

              {/* Action Buttons (Sticky Right) */}
              <TableCell
                className="sticky right-0 z-10 bg-card group-hover:bg-muted/40 text-right text-xs shadow-[-6px_0_10px_-4px_rgba(0,0,0,0.08)]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-end gap-1.5">
                  {(item.status === 'open' || item.status === 'unassigned') && item.category !== 'billing' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs px-2 text-primary hover:bg-primary/10 border-primary/30"
                      onClick={() => setSelectedComplaintForAssign(item as unknown as Complaint)}
                      title="Tugaskan Tim"
                    >
                      <Users className="w-3.5 h-3.5 mr-1" />
                      Tugaskan
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                    onClick={() => navigate(`/complaints/${item.id}`)}
                    title="Detail Tiket"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1" />
                    Detail
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="px-4 py-3 bg-muted/30 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Menampilkan {complaints.length} dari {total} tiket
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => onPageChange && onPageChange(currentPage - 1)}
              className="h-7 px-2"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Sebelumnya
            </Button>
            <span className="font-medium text-gray-700">
              Halaman {currentPage} dari {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange && onPageChange(currentPage + 1)}
              className="h-7 px-2"
            >
              Selanjutnya
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Reused Assignment Modal */}
      {selectedComplaintForAssign && (
        <ComplaintAssignModal
          isOpen={!!selectedComplaintForAssign}
          onClose={() => {
            setSelectedComplaintForAssign(null);
            if (onRefresh) onRefresh();
          }}
          complaint={selectedComplaintForAssign}
        />
      )}
    </div>
  );
};
