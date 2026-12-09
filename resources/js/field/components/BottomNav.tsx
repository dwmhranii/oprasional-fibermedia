import React from 'react';
import { useApp } from '../context/AppContext';
import { isNeedsQaReview } from '../utils/qaStatus';
import {
  Home,
  ClipboardList,
  Clock,
  UserPlus,
  User,
  Wallet,
} from 'lucide-react';

export type TabKey = 'beranda' | 'tugas' | 'sales' | 'absensi' | 'profil';

interface BottomNavProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  const {
    currentUser,
    workOrders,
    salesSubmissions,
    collectorVisits,
    todayAttendance,
    themeMode,
  } = useApp();
  const isDark = themeMode === 'dark';

  // Active tickets badge for technician's team
  const myTeamTicketsCount = workOrders.filter(
    (wo) =>
      (Number(wo.assigned_team_id) === Number(currentUser.team_id) ||
        (wo.assigned_team && currentUser.team_name && wo.assigned_team.toLowerCase() === currentUser.team_name.toLowerCase()) ||
        (wo.assigned_team_name && currentUser.team_name && wo.assigned_team_name.toLowerCase() === currentUser.team_name.toLowerCase())) &&
      ['assigned', 'accepted', 'on_the_way', 'arrived', 'in_progress', 'phase1_completed'].includes(wo.status)
  ).length;

  // Pending sales submissions badge for sales
  const myActiveSalesCount = salesSubmissions.filter(
    (sub) => sub.sales_id === currentUser.id && sub.status !== 'installed' && sub.status !== 'rejected'
  ).length;

  // Pending collector visits badge
  const pendingCollectorCount = collectorVisits.filter(
    (v) => v.visit_status === 'pending'
  ).length;

  const needsCheckIn = !todayAttendance;

  // Build role-specific navigation tabs (Pure PWA Field Operations — Teknisi, Sales, Collector)
  const getTabsForRole = (): Array<{
    key: TabKey;
    label: string;
    icon: React.ReactNode;
    badge?: number | boolean;
  }> => {
    if (currentUser.role === 'qa') {
      const pendingQaCount = workOrders.filter(isNeedsQaReview).length;
      return [
        {
          key: 'beranda',
          label: 'Beranda',
          icon: <Home className="w-5 h-5" />,
        },
        {
          key: 'tugas',
          label: 'Validasi QA',
          icon: <ClipboardList className="w-5 h-5" />,
          badge: pendingQaCount > 0 ? pendingQaCount : undefined,
        },
        {
          key: 'absensi',
          label: 'Absen',
          icon: <Clock className="w-5 h-5" />,
          badge: needsCheckIn,
        },
        {
          key: 'profil',
          label: 'Profil',
          icon: <User className="w-5 h-5" />,
        },
      ];
    }

    if (currentUser.role === 'teknisi') {
      return [
        {
          key: 'beranda',
          label: 'Beranda',
          icon: <Home className="w-5 h-5" />,
        },
        {
          key: 'tugas',
          label: 'Tugas',
          icon: <ClipboardList className="w-5 h-5" />,
          badge: myTeamTicketsCount > 0 ? myTeamTicketsCount : undefined,
        },
        {
          key: 'absensi',
          label: 'Absen',
          icon: <Clock className="w-5 h-5" />,
          badge: needsCheckIn,
        },
        {
          key: 'profil',
          label: 'Profil',
          icon: <User className="w-5 h-5" />,
        },
      ];
    }

    if (currentUser.role === 'sales') {
      return [
        {
          key: 'beranda',
          label: 'Beranda',
          icon: <Home className="w-5 h-5" />,
        },
        {
          key: 'sales',
          label: 'Pengajuan',
          icon: <UserPlus className="w-5 h-5" />,
          badge: myActiveSalesCount > 0 ? myActiveSalesCount : undefined,
        },
        {
          key: 'absensi',
          label: 'Absen',
          icon: <Clock className="w-5 h-5" />,
          badge: needsCheckIn,
        },
        {
          key: 'profil',
          label: 'Profil',
          icon: <User className="w-5 h-5" />,
        },
      ];
    }

    if (currentUser.role === 'collector') {
      return [
        {
          key: 'beranda',
          label: 'Beranda',
          icon: <Home className="w-5 h-5" />,
        },
        {
          key: 'sales',
          label: 'Kunjungan',
          icon: <Wallet className="w-5 h-5" />,
          badge: pendingCollectorCount > 0 ? pendingCollectorCount : undefined,
        },
        {
          key: 'absensi',
          label: 'Absen',
          icon: <Clock className="w-5 h-5" />,
          badge: needsCheckIn,
        },
        {
          key: 'profil',
          label: 'Profil',
          icon: <User className="w-5 h-5" />,
        },
      ];
    }

    // Admin / CS / Superadmin in PWA
    return [
      {
        key: 'beranda',
        label: 'Beranda',
        icon: <Home className="w-5 h-5" />,
      },
      {
        key: 'absensi',
        label: 'Absen',
        icon: <Clock className="w-5 h-5" />,
        badge: needsCheckIn,
      },
      {
        key: 'profil',
        label: 'Profil',
        icon: <User className="w-5 h-5" />,
      },
    ];
  };

  const tabs = getTabsForRole();
  const gridColsClass = tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-4';

  return (
    <nav
      aria-label="Navigasi Utama"
      className={`fixed bottom-0 left-0 right-0 z-40 backdrop-blur-2xl border-t transition-colors ${
        isDark
          ? 'bg-[#050C1D]/95 border-blue-950/80 shadow-[0_-8px_30px_-5px_rgba(0,0,0,0.7)]'
          : 'bg-white/95 border-slate-200 shadow-[0_-4px_20px_-4px_rgba(15,23,42,0.08)]'
      }`}
    >
      {/* Decorative Cyan Optical Hairline at Top of Bottom Dock */}
      <div
        className={`absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent ${
          isDark ? 'via-cyan-500/50' : 'via-sky-500/40'
        } to-transparent pointer-events-none`}
      />

      <div className={`max-w-md mx-auto grid ${gridColsClass} items-center h-16 px-2.5 py-1`}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onChangeTab(tab.key)}
              className={`min-h-[46px] flex flex-col items-center justify-center rounded-2xl py-1 px-1 transition-all duration-150 cursor-pointer relative ${
                isActive
                  ? isDark
                    ? 'bg-cyan-500/15 text-cyan-400 font-extrabold border border-cyan-500/30 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                    : 'bg-sky-50 text-sky-700 font-extrabold border border-sky-200 shadow-xs'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200 font-medium hover:bg-slate-800/40'
                  : 'text-slate-500 hover:text-slate-900 font-medium hover:bg-slate-100'
              }`}
            >
              <div className="relative">
                {tab.icon}
                {typeof tab.badge === 'number' && (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-cyan-500 text-slate-950 text-[10px] font-mono font-black shadow-xs">
                    {tab.badge}
                  </span>
                )}
                {tab.badge === true && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2 rounded-full bg-amber-400 shadow-xs animate-pulse" />
                )}
              </div>
              <span className="text-[11px] tracking-tight mt-0.5 whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
