import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { PwaNotificationItem } from '../types';
import { TabKey } from './BottomNav';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  FileText,
  Wrench,
  Clock,
  AlertTriangle,
  RefreshCw,
  X,
} from 'lucide-react';

interface NotificationBellDrawerProps {
  onNavigateTab?: (tab: TabKey) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const NotificationBellDrawer: React.FC<NotificationBellDrawerProps> = ({
  onNavigateTab,
  isOpen: controlledOpen,
  onOpenChange,
}) => {
  const {
    currentUser,
    notifications,
    unreadNotificationCount,
    isLoadingNotifications,
    refreshNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    refreshWorkOrders,
    pushPermission,
    subscribePush,
    testPush,
    themeMode,
    accentConfig,
  } = useApp();

  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (open: boolean) => {
    if (onOpenChange) {
      onOpenChange(open);
    } else {
      setInternalOpen(open);
    }
  };
  const [isTestingPush, setIsTestingPush] = useState(false);
  const isDark = themeMode === 'dark';

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
    if (diffSec < 60) return 'Baru saja';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mnt lalu`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
    return `${Math.floor(diffSec / 86400)} hr lalu`;
  };

  const resolveTargetTab = (item: PwaNotificationItem): TabKey => {
    const urlStr = String(item.url || item.data?.url || '');
    if (urlStr.includes('tab=absensi') || item.type.includes('attendance')) {
      return 'absensi';
    }
    if (
      urlStr.includes('tab=sales') ||
      item.type.includes('submission') ||
      item.type.includes('document') ||
      item.type.includes('provisioning') ||
      item.type.includes('psb_completed')
    ) {
      return currentUser?.role === 'sales' ? 'sales' : 'beranda';
    }
    if (
      urlStr.includes('tab=tugas') ||
      item.type.includes('task') ||
      item.type.includes('ticket') ||
      item.type.includes('rework')
    ) {
      return currentUser?.role === 'teknisi' || currentUser?.role === 'qa' ? 'tugas' : 'beranda';
    }
    return 'beranda';
  };

  const renderIcon = (type: string) => {
    if (type.includes('rework') || type.includes('flagged') || type.includes('sla')) {
      return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
    }
    if (type.includes('attendance')) {
      return <Clock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />;
    }
    if (type.includes('submission') || type.includes('document') || type.includes('psb_completed') || type.includes('provisioning')) {
      return <FileText className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />;
    }
    if (type.includes('task') || type.includes('ticket')) {
      return <Wrench className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />;
    }
    return <Bell className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />;
  };

  const handleItemClick = async (item: PwaNotificationItem) => {
    if (!item.read_at) {
      await markNotificationAsRead(item.id);
    }
    const targetTab = resolveTargetTab(item);
    if (targetTab === 'tugas') {
      refreshWorkOrders().catch(() => {});
    }
    setIsOpen(false);
    if (onNavigateTab) {
      onNavigateTab(targetTab);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) {
            refreshNotifications().catch(() => {});
          }
        }}
        className={`relative flex items-center justify-center h-8 w-8 rounded-lg border transition cursor-pointer ${
          isDark
            ? 'border-blue-800/70 bg-[#0C1933] text-slate-200 hover:bg-[#122449]'
            : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
        }`}
        title="Pusat Notifikasi"
        aria-label="Buka Pusat Notifikasi"
      >
        <Bell className={`w-4 h-4 ${isDark ? 'text-cyan-300' : 'text-sky-600'}`} />
        {unreadNotificationCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-sm tabular-nums">
            {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40 sm:bg-transparent"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div
            className={`fixed sm:absolute right-2 left-2 sm:left-auto sm:right-0 top-14 sm:top-auto sm:mt-2 sm:w-96 max-h-[78vh] flex flex-col rounded-2xl border shadow-2xl z-[60] overflow-hidden animate-in fade-in zoom-in-95 ${
              isDark
                ? 'bg-[#081329] border-blue-800/80 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Header Laci */}
            <div
              className={`px-3.5 py-3 border-b flex items-center justify-between gap-2 ${
                isDark ? 'border-blue-900/60 bg-[#050C1B]' : 'border-slate-100 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 shrink-0" style={{ color: accentConfig.secondaryHex }} />
                <span className="font-extrabold text-xs tracking-wide truncate">
                  Pusat Notifikasi
                </span>
                {unreadNotificationCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                    {unreadNotificationCount} baru
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllNotificationsAsRead()}
                    className="px-2 py-1 rounded-lg text-[10px] font-bold text-cyan-400 hover:bg-cyan-500/10 flex items-center gap-1 transition cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Tandai dibaca</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => refreshNotifications()}
                  className="p-1 rounded-lg text-slate-400 hover:text-cyan-400 transition cursor-pointer"
                  title="Muat ulang notifikasi"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingNotifications ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-400 transition cursor-pointer"
                  aria-label="Tutup Pusat Notifikasi"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Status & Tombol Web Push */}
            <div
              className={`px-3.5 py-2 border-b flex items-center justify-between gap-2 text-[11px] ${
                isDark ? 'border-blue-900/50 bg-[#0A1730]' : 'border-slate-100 bg-sky-50/70'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <BellRing className={`w-3.5 h-3.5 shrink-0 ${pushPermission === 'granted' ? 'text-emerald-400' : 'text-amber-400'}`} />
                <span className="truncate text-[11px]">
                  {pushPermission === 'granted'
                    ? 'Push & Suara HP Aktif'
                    : pushPermission === 'denied'
                    ? 'Izin Push diblokir browser'
                    : pushPermission === 'unsupported'
                    ? 'Browser hanya mendukung notifikasi layar'
                    : 'Notifikasi Push HP belum aktif'}
                </span>
              </div>
              {pushPermission !== 'denied' && pushPermission !== 'unsupported' && (
                <button
                  type="button"
                  disabled={isTestingPush}
                  onClick={async () => {
                    setIsTestingPush(true);
                    try {
                      if (pushPermission !== 'granted') {
                        await subscribePush();
                      } else {
                        await testPush();
                      }
                    } finally {
                      setIsTestingPush(false);
                    }
                  }}
                  className="px-2 py-1 rounded-lg text-[10px] font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition cursor-pointer shrink-0 flex items-center gap-1"
                >
                  {pushPermission === 'granted' ? <Check className="w-3 h-3" /> : <BellRing className="w-3 h-3" />}
                  <span>{pushPermission === 'granted' ? 'Tes Suara' : 'Aktifkan'}</span>
                </button>
              )}
            </div>

            {/* Daftar Notifikasi */}
            <div className="overflow-y-auto flex-1 divide-y divide-blue-900/30">
              {notifications.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <Bell className="w-8 h-8 mx-auto text-slate-500 opacity-50" />
                  <p className="text-xs font-bold">Belum ada notifikasi</p>
                  <p className="text-[11px] text-slate-400">
                    Pembaruan Work Order, pengajuan PSB, dan absensi akan tampil di sini.
                  </p>
                </div>
              ) : (
                notifications.map((item) => {
                  const isUnread = !item.read_at;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`w-full text-left px-3.5 py-3 flex items-start gap-2.5 transition cursor-pointer ${
                        isUnread
                          ? isDark
                            ? 'bg-cyan-500/10 hover:bg-cyan-500/15'
                            : 'bg-sky-50 hover:bg-sky-100/70'
                          : isDark
                          ? 'hover:bg-white/5'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      {renderIcon(item.type)}
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-xs leading-snug ${isUnread ? 'font-extrabold' : 'font-semibold text-slate-400'}`}>
                            {item.title}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </div>
                        <p className={`text-[11px] leading-relaxed ${isUnread ? (isDark ? 'text-slate-200' : 'text-slate-700') : 'text-slate-400'}`}>
                          {item.message}
                        </p>
                      </div>
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0 mt-1.5" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
