import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { BellRing, X } from 'lucide-react';

export const NotificationPermissionBanner: React.FC = () => {
  const { currentUser, isOnline, pushPermission, subscribePush, themeMode } = useApp();
  const [dismissed, setDismissed] = useState(false);
  const [activating, setActivating] = useState(false);

  if (!currentUser || !isOnline || dismissed || pushPermission !== 'default') {
    return null;
  }

  const isDark = themeMode === 'dark';

  return (
    <div
      className={`mb-3 rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 text-xs shadow-xs ${
        isDark
          ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-100'
          : 'bg-sky-50 border-sky-200 text-sky-950'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <BellRing className="w-4 h-4 text-cyan-400 shrink-0" />
        <p className="text-[11px] leading-snug">
          Aktifkan notifikasi agar panggilan tugas, status pengajuan, &amp; tinjauan langsung berbunyi.
        </p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={activating}
          onClick={async () => {
            setActivating(true);
            try {
              await subscribePush();
            } finally {
              setActivating(false);
            }
          }}
          className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-extrabold text-[11px] hover:bg-cyan-400 transition cursor-pointer"
        >
          {activating ? 'Memproses...' : 'Aktifkan'}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-200 transition cursor-pointer"
          aria-label="Tutup ajakan notifikasi"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
