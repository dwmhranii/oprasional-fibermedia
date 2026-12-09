import React from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import type { ComplaintListItem } from '../../types/complaint';
import { ComplaintStatusBadge } from './ComplaintStatusBadge';
import { formatDate } from '../../lib/formatters';

interface ComplaintDuplicateAlertProps {
  duplicates: ComplaintListItem[];
  className?: string;
  onViewTicket?: (id: number) => void;
}

export const ComplaintDuplicateAlert: React.FC<ComplaintDuplicateAlertProps> = ({
  duplicates = [],
  className = '',
  onViewTicket,
}) => {
  if (duplicates.length === 0) return null;

  return (
    <div
      className={`rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 shadow-sm text-foreground ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="p-1.5 bg-rose-500/20 rounded-lg text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="flex-1 space-y-2">
          <div>
            <h4 className="text-sm font-bold text-rose-700 dark:text-rose-300">
              Pembuatan Tiket Diblokir: Pelanggan Masih Memiliki Tiket Aktif ({duplicates.length})
            </h4>
            <p className="text-xs text-rose-700/90 dark:text-rose-200/90 leading-relaxed">
              Tidak dapat membuat tiket ganda untuk pelanggan yang sama. Selesaikan atau batalkan tiket pengaduan aktif di bawah ini terlebih dahulu.
            </p>
          </div>

          <div className="space-y-1.5 pt-1">
            {duplicates.map((dup) => (
              <div
                key={dup.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-card border border-rose-500/30 rounded-lg px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground font-mono">{dup.ticket_number}</span>
                  <ComplaintStatusBadge status={dup.status} />
                  <span className="text-muted-foreground">• {dup.subject}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-muted-foreground">
                    {formatDate(dup.created_at)}
                  </span>
                  {onViewTicket && (
                    <button
                      type="button"
                      onClick={() => onViewTicket(dup.id)}
                      className="text-rose-700 dark:text-rose-300 hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Lihat Tiket</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
