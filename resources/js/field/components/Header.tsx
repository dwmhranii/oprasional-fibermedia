import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { PWAInstallButton } from './PWAInstallButton';
import { NotificationBellDrawer } from './NotificationBellDrawer';
import { TabKey } from './BottomNav';
import {
  UserCheck,
  Wifi,
  WifiOff,
  Inbox,
  ChevronDown,
  Palette,
  Sun,
  Moon,
  Check,
  LogOut,
  User,
  ChevronRight,
} from 'lucide-react';

interface HeaderProps {
  onOpenOutbox: () => void;
  onNavigateTab?: (tab: TabKey) => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenOutbox, onNavigateTab }) => {
  const {
    currentUser,
    setCurrentUser,
    logout,
    allUsers,
    isOnline,
    setIsOnline,
    offlineQueue,
    isTeamReady,
    teams,
    themeMode,
    setThemeMode,
    accentPreset,
    setAccentPreset,
    accentConfig,
    allAccentPresets,
  } = useApp();

  const [timeStr, setTimeStr] = useState<string>('');
  const [activeMenu, setActiveMenu] = useState<'none' | 'notifications' | 'profile'>('none');
  const showRoleMenu = activeMenu === 'profile';
  const setShowRoleMenu = (open: boolean) => setActiveMenu(open ? 'profile' : 'none');
  const headerRef = useRef<HTMLElement | null>(null);

  // Close open header card when clicking outside header
  useEffect(() => {
    if (activeMenu === 'none') return;
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setActiveMenu('none');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeMenu]);

  // Live WIB clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatted = new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
      }).format(now);
      setTimeStr(`${formatted} WIB`);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Calculate ready teams
  const readyTeamsCount = teams.filter((t) => isTeamReady(t.id).isReady).length;

  const isDark = themeMode === 'dark';

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2.5 backdrop-blur-xl border-b transition-colors ${
        isDark
          ? 'bg-[#040816]/95 border-blue-900/60 text-white shadow-[0_4px_25px_-4px_rgba(0,0,0,0.6)]'
          : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      {/* Decorative Cyan Optical Accent Line at Bottom of Navbar */}
      <div
        className={`absolute bottom-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent ${
          isDark ? 'via-cyan-500/60' : 'via-sky-500/50'
        } to-transparent pointer-events-none`}
      />
      {/* Zone 1: Official Brand Logo with Optical Accent */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink">
        <a href="/" className="flex items-center gap-1.5 sm:gap-2 hover:opacity-90 transition-opacity min-w-0">
          <img
            src="/logo-fibermedia-play.png"
            alt="Fibermedia Play"
            className="h-5 sm:h-7 w-auto max-w-[78px] sm:max-w-none object-contain drop-shadow-xs shrink-0"
          />
          <span
            className={`text-[8px] sm:text-[9px] font-mono font-bold px-1 sm:px-1.5 py-0.5 rounded uppercase tracking-wider border shrink-0 hidden min-[400px]:inline-block ${
              isDark ? '' : 'bg-amber-50 text-amber-700 border-amber-300'
            }`}
            style={
              isDark
                ? {
                    color: accentConfig.secondaryHex,
                    borderColor: `${accentConfig.primaryHex}55`,
                    backgroundColor: `${accentConfig.primaryHex}18`,
                  }
                : undefined
            }
          >
            LAPANGAN
          </span>
        </a>
        <div className="hidden sm:flex items-center gap-1.5 ml-1">
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold ${
              isOnline
                ? isDark
                  ? 'text-emerald-400'
                  : 'text-emerald-700'
                : isDark
                ? 'text-amber-400'
                : 'text-amber-700'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            {isOnline ? 'Online' : 'Luring'}
          </span>
          <span className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-300'}`}>·</span>
          <span className={`text-[10px] font-mono tracking-tight ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {timeStr || 'WIB'}
          </span>
        </div>
      </div>

      {/* Zone 2: Contextual Info (Desktop/Tablet) */}
      <div className={`hidden md:flex items-center gap-3 text-xs font-mono ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
            isDark ? 'bg-[#0B1730] border-blue-900/60' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <span
            className={`font-semibold ${isDark ? '' : 'text-slate-800'}`}
            style={isDark ? { color: accentConfig.secondaryHex } : undefined}
          >
            {timeStr}
          </span>
        </div>
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
            isDark ? 'bg-[#0B1730] border-blue-900/60' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Tim Siap:</span>
          <span className={`font-bold tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
            {readyTeamsCount}/{teams.length}
          </span>
        </div>
      </div>

      {/* Zone 3: Theme Picker, Network Toggle, Outbox, & Role Switcher */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Outbox Badge (Only when there are pending offline items) */}
        {offlineQueue.length > 0 && (
          <button
            onClick={() => {
              setActiveMenu('none');
              onOpenOutbox();
            }}
            className="relative flex items-center justify-center h-8 px-2 rounded-lg bg-cyan-950/60 border border-cyan-500/50 text-cyan-300 hover:bg-cyan-900/60 transition text-xs font-mono font-bold cursor-pointer"
            title="Antrean Offline Outbox"
          >
            <Inbox className="w-3.5 h-3.5 mr-1 text-cyan-400" />
            <span>{offlineQueue.length}</span>
          </button>
        )}

        {/* PWA Install Button */}
        <PWAInstallButton />

        {/* Pusat Notifikasi (Lonceng + Laci Notifikasi Lintas Peran) */}
        <NotificationBellDrawer
          onNavigateTab={onNavigateTab}
          isOpen={activeMenu === 'notifications'}
          onOpenChange={(open) => setActiveMenu(open ? 'notifications' : 'none')}
        />

        {/* 1-Click Day / Dark Mode Toggle */}
        <button
          onClick={() => {
            setActiveMenu('none');
            setThemeMode(themeMode === 'dark' ? 'day' : 'dark');
          }}
          className={`flex items-center justify-center h-8 w-8 rounded-lg border transition cursor-pointer ${
            isDark
              ? 'border-blue-800/70 bg-[#0C1933] text-slate-200 hover:bg-[#122449]'
              : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
          title={themeMode === 'dark' ? 'Ganti ke Day Mode (Mode Terang)' : 'Ganti ke Dark Mode (Mode Gelap)'}
          aria-label="Ganti Mode Tampilan"
        >
          {themeMode === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-sky-600" />
          )}
        </button>

        {/* User Profile & Quick Settings Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setActiveMenu((prev) => (prev === 'profile' ? 'none' : 'profile'));
            }}
            className={`flex items-center gap-1.5 h-8 px-2 rounded-lg border transition text-xs cursor-pointer font-semibold ${
              isDark
                ? 'bg-[#0C1933] border-blue-800/70 text-slate-100 hover:bg-[#122449]'
                : 'bg-slate-100 border-slate-200 text-slate-800 hover:bg-slate-200'
            }`}
            aria-label="Menu Pengguna PWA"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-5 h-5 rounded-md object-cover border border-blue-400/50 shrink-0"
            />
            <span className="max-w-[68px] sm:max-w-[120px] truncate">
              {currentUser.name.split(' ')[0]}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {showRoleMenu && (
            <>
              <div
                className="fixed inset-0 z-50"
                onClick={() => setShowRoleMenu(false)}
                aria-hidden="true"
              />
              <div
                className={`absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.25rem)] rounded-2xl border p-3.5 shadow-2xl z-[60] animate-in fade-in zoom-in-95 text-xs space-y-3 ${
                  isDark
                    ? 'bg-[#081329] border-blue-800/80 text-slate-100'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
              {/* User Identity Card */}
              <div className={`flex items-center gap-2.5 pb-2.5 border-b ${isDark ? 'border-blue-900/60' : 'border-slate-200'}`}>
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-xl object-cover border-2 shrink-0"
                  style={{ borderColor: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
                />
                <div className="truncate flex-1">
                  <p className={`font-extrabold truncate text-xs ${isDark ? 'text-white' : 'text-slate-900'}`}>{currentUser.name}</p>
                  <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{currentUser.email}</p>
                  <span
                    className={`inline-block mt-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded uppercase font-bold border ${
                      isDark ? '' : 'bg-amber-50 text-amber-800 border-amber-300'
                    }`}
                    style={
                      isDark
                        ? {
                            color: accentConfig.secondaryHex,
                            borderColor: `${accentConfig.primaryHex}55`,
                            backgroundColor: `${accentConfig.primaryHex}18`,
                          }
                        : undefined
                    }
                  >
                    {currentUser.role} {currentUser.team_name ? `· ${currentUser.team_name}` : ''}
                  </span>
                </div>
              </div>

              {/* Quick Link to Profile Settings */}
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => {
                    setShowRoleMenu(false);
                    onNavigateTab('profil');
                  }}
                  className={`w-full flex items-center justify-between p-2 rounded-xl border transition cursor-pointer text-xs ${
                    isDark
                      ? 'border-slate-700/60 bg-white/5 hover:bg-white/10 text-slate-200'
                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <span className="font-semibold flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }} />
                    Ubah Profil & Kata Sandi
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}

              {/* Day / Dark Mode Switcher in Menu */}
              <div>
                <span className={`text-[10px] font-mono font-bold uppercase tracking-wider block mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Mode Tampilan
                </span>
                <div
                  className={`grid grid-cols-2 gap-1.5 p-1 rounded-xl border ${
                    isDark ? 'bg-[#050C1B] border-blue-900/60' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <button
                    onClick={() => setThemeMode('dark')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer ${
                      themeMode === 'dark'
                        ? 'bg-blue-950 text-white border border-blue-700/70 shadow-xs'
                        : isDark
                        ? 'text-slate-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Moon className={`w-3.5 h-3.5 ${isDark ? 'text-cyan-400' : 'text-sky-600'}`} />
                    <span>Mode Gelap</span>
                  </button>
                  <button
                    onClick={() => setThemeMode('day')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer ${
                      themeMode === 'day'
                        ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    <span>Mode Terang</span>
                  </button>
                </div>
              </div>

              {/* 5 Accent Presets */}
              <div>
                <span className={`text-[10px] font-mono font-bold uppercase tracking-wider block mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Warna Aksen Lapangan
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {allAccentPresets.map((preset) => {
                    const isSelected = accentPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() => setAccentPreset(preset.id)}
                        className={`h-7 rounded-lg flex items-center justify-center border transition cursor-pointer ${
                          isSelected
                            ? isDark
                              ? 'border-white shadow-md'
                              : 'border-slate-900 ring-2 ring-slate-900/20 shadow-sm'
                            : isDark
                            ? 'border-slate-700/60 opacity-70 hover:opacity-100'
                            : 'border-slate-300 opacity-80 hover:opacity-100'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${preset.primaryHex}, ${preset.secondaryHex})`,
                        }}
                        title={preset.name}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 text-slate-950 stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Online/Offline Status & Simulation Toggle */}
              <div className={`pt-2 border-t flex items-center justify-between text-[11px] ${isDark ? 'border-blue-900/60' : 'border-slate-200'}`}>
                <div className="flex items-center gap-1.5">
                  {isOnline ? (
                    <span className={`flex items-center gap-1 font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                      <Wifi className="w-3.5 h-3.5" />
                      <span>Jaringan Online</span>
                    </span>
                  ) : (
                    <span className={`flex items-center gap-1 font-medium ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                      <WifiOff className="w-3.5 h-3.5" />
                      <span>Mode Luring</span>
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setIsOnline(!isOnline)}
                  className={`text-[10px] font-mono underline cursor-pointer ${
                    isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isOnline ? 'Uji Luring' : 'Sambungkan'}
                </button>
              </div>

              {/* Device Binding Info */}
              <div className={`text-[10px] font-mono pt-1 border-t space-y-0.5 ${isDark ? 'text-slate-400 border-blue-900/60' : 'text-slate-500 border-slate-200'}`}>
                <p>ID Perangkat: #{currentUser.device_uuid || 'DEV-PWA-OK'}</p>
                <p className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>Sesi Keamanan: 12 Jam Aktif</p>
              </div>

              {/* Logout Button */}
              <div className={`pt-2 border-t ${isDark ? 'border-blue-900/60' : 'border-slate-200'}`}>
                <button
                  onClick={() => {
                    setShowRoleMenu(false);
                    logout();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs border transition cursor-pointer ${
                    isDark
                      ? 'text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30'
                      : 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
                  }`}
                >
                  <span className="font-extrabold">Keluar Akun PWA</span>
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
