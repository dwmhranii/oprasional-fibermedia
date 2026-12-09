import React, { useEffect, useState } from 'react';
import { Clock, AlertTriangle, ShieldCheck } from 'lucide-react';
import { TERMS, STATUS_LABELS } from '../i18n/id';

interface QaCountdownBadgeProps {
  deadlineAt?: string | null;
  isExpired?: boolean;
  bypassedTimeout?: boolean;
  reviewStatus?: string | null;
  size?: 'sm' | 'md';
  className?: string;
  onExpire?: () => void;
}

export const QaCountdownBadge: React.FC<QaCountdownBadgeProps> = ({
  deadlineAt,
  isExpired = false,
  bypassedTimeout = false,
  reviewStatus,
  size = 'md',
  className = '',
  onExpire,
}) => {
  const calculateSecondsLeft = () => {
    if (!deadlineAt) return 0;
    const diff = Math.floor((new Date(deadlineAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  };

  const [secondsLeft, setSecondsLeft] = useState<number>(calculateSecondsLeft);

  useEffect(() => {
    if (!deadlineAt) return;

    setSecondsLeft(calculateSecondsLeft());

    const timer = setInterval(() => {
      const remaining = calculateSecondsLeft();
      setSecondsLeft(remaining);
      if (remaining <= 0 && onExpire) {
        onExpire();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [deadlineAt]);

  // Jika sudah disetujui QA, parent komponen sudah menampilkan badge status review
  if (reviewStatus === 'approved') {
    return null;
  }

  const isTimeOver = bypassedTimeout || isExpired || (deadlineAt && secondsLeft <= 0);

  // Jika batas waktu habis atau dibypass tanpa approval PIC
  if (isTimeOver) {
    return (
      <span
        title={TERMS.qaWithoutApprovalDescription}
        className={`inline-flex items-center gap-1 font-bold rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 ${
          size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
        } ${className}`}
      >
        <AlertTriangle className={size === 'sm' ? 'w-3 h-3 text-amber-600 dark:text-amber-400' : 'w-3.5 h-3.5 text-amber-600 dark:text-amber-400'} />
        <span>{TERMS.qaWithoutApproval}</span>
      </span>
    );
  }

  // Jika sedang berjalan hitung mundur
  if (deadlineAt && secondsLeft > 0) {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = secondsLeft % 60;
    const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    return (
      <span
        title={`${TERMS.qaCountdown}: ${timeFormatted}`}
        className={`inline-flex items-center gap-1 font-mono font-bold rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 ${
          size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
        } ${className}`}
      >
        <Clock className={`animate-pulse text-purple-600 dark:text-purple-400 ${size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
        <span>{timeFormatted}</span>
      </span>
    );
  }

  return null;
};

export default QaCountdownBadge;
