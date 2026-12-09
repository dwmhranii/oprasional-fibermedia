import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Smartphone,
  ShieldCheck,
  Award,
  Users,
  MapPin,
  Database,
  LogOut,
  TrendingUp,
  Palette,
  Sun,
  Moon,
  Check,
  User as UserIcon,
  KeyRound,
  Eye,
  EyeOff,
  Save,
  Lock,
  AlertCircle,
  CheckCircle2,
  Bell,
  BellRing,
} from 'lucide-react';

interface ProfileScreenProps {
  onOpenOutbox: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onOpenOutbox }) => {
  const {
    currentUser,
    logout,
    updateUserProfile,
    updateUserPassword,
    kpiTeams,
    kpiTeknisi,
    kpiSales,
    currentGps,
    gpsSimulationMode,
    setGpsSimulationMode,
    offlineQueue,
    showToast,
    themeMode,
    setThemeMode,
    accentPreset,
    setAccentPreset,
    accentConfig,
    allAccentPresets,
    pushPermission,
    subscribePush,
    testPush,
  } = useApp();

  const [isTestingPush, setIsTestingPush] = useState<boolean>(false);

  const isDark = themeMode === 'dark';

  // Profile Edit State
  const [profileName, setProfileName] = useState<string>(currentUser?.name || '');
  const [profilePhone, setProfilePhone] = useState<string>(currentUser?.phone || '');
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Password Edit State
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showCurrentPassword, setShowCurrentPassword] = useState<boolean>(false);
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
  const [isSavingPassword, setIsSavingPassword] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const cardSurfaceClass = isDark
    ? 'bg-[#0B1730]/90 border-blue-900/60 text-slate-100 shadow-lg'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';

  const subSurfaceClass = isDark
    ? 'bg-[#071022] border-blue-950/80 text-slate-300'
    : 'bg-slate-50 border-slate-200/70 text-slate-700';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!profileName.trim()) {
      setProfileError('Nama lengkap tidak boleh kosong.');
      return;
    }

    setIsSavingProfile(true);
    const result = await updateUserProfile(profileName, profilePhone);
    setIsSavingProfile(false);

    if (result.success) {
      setProfileSuccess(result.message);
      setTimeout(() => setProfileSuccess(null), 4000);
    } else {
      setProfileError(result.message);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Kata sandi saat ini wajib diisi.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setIsSavingPassword(true);
    const result = await updateUserPassword(currentPassword, newPassword, confirmPassword);
    setIsSavingPassword(false);

    if (result.success) {
      setPasswordSuccess(result.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(null), 4000);
    } else {
      setPasswordError(result.message);
    }
  };

  // Lookup role-specific KPI (with safe defaults when live KPI list is empty)
  const myTechKpi = kpiTeknisi.find((k) => k.user_id === currentUser.id) ||
    kpiTeknisi[0] || {
      user_id: currentUser.id,
      name: currentUser.name,
      team_id: currentUser.team_id || 0,
      team_name: currentUser.team_name || 'Tim Lapangan',
      present_days: 0,
      work_days: 26,
      attendance_rate: 0,
      phase2_completion_rate: 0,
      location_validity_rate: 0,
      sla_timeliness_rate: 0,
      total_score: 0,
    };
  const myTeamKpi = kpiTeams.find((k) => k.team_id === currentUser.team_id) ||
    kpiTeams[0] || {
      team_id: currentUser.team_id || 0,
      team_name: currentUser.team_name || 'Tim Lapangan',
      total_tickets: 0,
      sla_ontime_rate: 0,
      repeat_ticket_rate: 0,
      proof_quality_rate: 0,
      satisfaction_score: 0,
      total_score: 0,
    };
  const mySalesKpi = kpiSales.find((k) => k.user_id === currentUser.id) ||
    kpiSales[0] || {
      user_id: currentUser.id,
      name: currentUser.name,
      total_submissions: 0,
      conversion_rate: 0,
      retention_3month_rate: 0,
      ontime_payment_first_month: 0,
      data_quality_rate: 0,
      attendance_rate: 0,
      total_score: 0,
    };

  const handleLogoutAttempt = () => {
    if (offlineQueue.length > 0) {
      alert(
        `Tidak dapat keluar akun: Masih ada ${offlineQueue.length} data di Antrean Offline (Outbox) yang belum terkirim ke server.`
      );
      return;
    }
    if (window.confirm('Apakah Anda yakin ingin keluar dari sesi PWA ini?')) {
      logout();
      showToast('Sesi PWA telah diakhiri.');
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* User Identity & Registered Device Card */}
      <div
        className={`rounded-2xl p-4 border space-y-4 ${
          isDark
            ? 'bg-gradient-to-br from-[#071229] via-[#0B1B3B] to-[#08132B] text-white shadow-xl'
            : 'bg-white border-slate-200 text-slate-900 shadow-xs'
        }`}
        style={
          isDark
            ? {
                borderColor: `${accentConfig.primaryHex}55`,
                boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
              }
            : undefined
        }
      >
        <div className="flex items-center gap-3.5">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-14 h-14 rounded-2xl object-cover border-2"
            style={{ borderColor: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
          />
          <div className="flex-1 min-w-0">
            <h1 className={`text-base font-extrabold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {currentUser.name}
            </h1>
            <p
              className="text-xs font-bold capitalize"
              style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
            >
              {currentUser.role} {currentUser.team_name ? `· ${currentUser.team_name}` : ''}
            </p>
            <p className={`text-[11px] font-mono truncate mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {currentUser.email} · {currentUser.phone}
            </p>
          </div>
        </div>

        {/* Registered Device Box */}
        <div
          className={`p-3 rounded-xl border space-y-2 text-xs ${
            isDark
              ? 'bg-[#050C1B]/90 border-blue-900/70'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Smartphone
                className="w-4 h-4 shrink-0"
                style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
              />
              <div>
                <span className={`text-[10px] block font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Perangkat Terdaftar
                </span>
                <span className={`font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {currentUser.device_model || 'Perangkat Lapangan'}
                </span>
              </div>
            </div>
            <span className={`font-medium text-[11px] flex items-center gap-1 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
              <ShieldCheck className="w-3.5 h-3.5" />
              Aktif
            </span>
          </div>

          {/* Notifikasi Push & Nada Dering */}
          <div className={`pt-2 border-t flex items-center justify-between gap-2 ${isDark ? 'border-blue-900/40' : 'border-slate-200'}`}>
            <div className="flex items-center gap-2">
              <Bell className={`w-4 h-4 shrink-0 ${isDark ? 'text-cyan-400' : 'text-sky-600'}`} />
              <div>
                <span className={`text-[10px] block font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Notifikasi Push HP
                </span>
                <span className={`text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {pushPermission === 'granted'
                    ? 'Aktif (Menerima Panggilan Tugas & Getar)'
                    : 'Belum Diizinkan'}
                </span>
              </div>
            </div>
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
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 hover:brightness-110 active:scale-95 transition cursor-pointer shrink-0 flex items-center gap-1 shadow-sm"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>{pushPermission === 'granted' ? 'Tes Notifikasi' : 'Aktifkan'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          PENGATURAN PROFIL & KEAMANAN AKUN (Ubah Nama, Profil & Kata Sandi)
         ===================================================================== */}
      <div className={`rounded-2xl p-4 border space-y-4 ${cardSurfaceClass}`}>
        <div
          className={`flex items-center justify-between pb-2.5 border-b ${
            isDark ? 'border-blue-900/60' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2">
            <UserIcon
              className="w-4 h-4"
              style={{ color: accentConfig.secondaryHex }}
            />
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider">
                Pengaturan Akun & Profil
              </h2>
              <p className="text-[11px] text-slate-400">
                Perbarui nama pengguna, kontak telepon, dan kata sandi
              </p>
            </div>
          </div>
        </div>

        {/* Form 1: Ubah Data Profil */}
        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              <UserIcon className="w-3.5 h-3.5 text-slate-400" />
              Data Identitas Pengguna
            </span>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="Masukkan nama lengkap..."
                className={`w-full px-3 py-2 rounded-xl border text-xs transition ${subSurfaceClass} focus:outline-none`}
                style={{
                  borderColor: isDark ? 'rgba(30, 58, 110, 0.8)' : '#e2e8f0',
                }}
                required
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className={`w-full px-3 py-2 rounded-xl border text-xs transition ${subSurfaceClass} focus:outline-none`}
                style={{
                  borderColor: isDark ? 'rgba(30, 58, 110, 0.8)' : '#e2e8f0',
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
              <div className={`p-2 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-slate-400 block text-[10px]">Email Akun</span>
                <span className="font-mono text-slate-200 truncate block">{currentUser.email}</span>
              </div>
              <div className={`p-2 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-slate-400 block text-[10px]">Peran Operasional</span>
                <span className="font-semibold capitalize block" style={{ color: accentConfig.secondaryHex }}>
                  {currentUser.role}
                </span>
              </div>
            </div>
          </div>

          {profileError && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          {profileSuccess && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSavingProfile}
            className="w-full py-2.5 px-4 rounded-xl text-white font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-md disabled:opacity-50"
            style={{
              background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
            }}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSavingProfile ? 'Menyimpan Profil...' : 'Simpan Perubahan Profil'}</span>
          </button>
        </form>

        <div className={`pt-3 border-t ${isDark ? 'border-blue-900/60' : 'border-slate-100'}`} />

        {/* Form 2: Ubah Kata Sandi */}
        <form onSubmit={handleSavePassword} className="space-y-3">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
              Keamanan Kata Sandi
            </span>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Kata Sandi Saat Ini
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Masukkan kata sandi saat ini..."
                  className={`w-full px-3 py-2 pr-10 rounded-xl border text-xs transition ${subSurfaceClass} focus:outline-none`}
                  style={{
                    borderColor: isDark ? 'rgba(30, 58, 110, 0.8)' : '#e2e8f0',
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter..."
                  className={`w-full px-3 py-2 pr-10 rounded-xl border text-xs transition ${subSurfaceClass} focus:outline-none`}
                  style={{
                    borderColor: isDark ? 'rgba(30, 58, 110, 0.8)' : '#e2e8f0',
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru..."
                  className={`w-full px-3 py-2 pr-10 rounded-xl border text-xs transition ${subSurfaceClass} focus:outline-none`}
                  style={{
                    borderColor: isDark ? 'rgba(30, 58, 110, 0.8)' : '#e2e8f0',
                  }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {passwordError && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSavingPassword}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-600/70 hover:border-slate-500 text-slate-200 hover:text-white font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.6)' : 'rgba(241, 245, 249, 0.8)',
            }}
          >
            <Lock className="w-3.5 h-3.5" style={{ color: accentConfig.secondaryHex }} />
            <span>{isSavingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}</span>
          </button>
        </form>
      </div>

      {/* =====================================================================
          ISP THEME & 5-COLOR PRESET CUSTOMIZATION PANEL
         ===================================================================== */}
      <div className={`rounded-2xl p-4 border space-y-3.5 ${cardSurfaceClass}`}>
        <div
          className={`flex items-center justify-between pb-2.5 border-b ${
            isDark ? 'border-blue-900/60' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2">
            <Palette
              className="w-4 h-4"
              style={{ color: accentConfig.secondaryHex }}
            />
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider">
                Pengaturan Tampilan & Tema ISP
              </h2>
              <p className="text-[11px] text-slate-400">
                Mode Dark / Day & 5 Pilihan Warna Aksen Telemetri
              </p>
            </div>
          </div>
          <span
            className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded uppercase"
            style={{
              backgroundColor: `${accentConfig.primaryHex}22`,
              color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex,
            }}
          >
            {accentConfig.name}
          </span>
        </div>

        {/* Dark vs Day Mode Selector */}
        <div>
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            1. Mode Pencahayaan Layar
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setThemeMode('dark')}
              style={
                themeMode === 'dark'
                  ? {
                      borderColor: accentConfig.primaryHex,
                      boxShadow: `0 0 10px ${accentConfig.glowRgba}`,
                    }
                  : undefined
              }
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                themeMode === 'dark'
                  ? 'bg-[#102348] text-white shadow-sm'
                  : subSurfaceClass
              }`}
            >
              <Moon className="w-4 h-4" style={{ color: accentConfig.secondaryHex }} />
              <span>Dark Blue ISP (Default)</span>
            </button>
            <button
              onClick={() => setThemeMode('day')}
              style={
                themeMode === 'day'
                  ? {
                      borderColor: accentConfig.primaryHex,
                      boxShadow: `0 0 10px ${accentConfig.glowRgba}`,
                    }
                  : undefined
              }
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                themeMode === 'day'
                  ? 'bg-sky-50 text-slate-900 shadow-sm'
                  : subSurfaceClass
              }`}
            >
              <Sun className="w-4 h-4 text-amber-400" />
              <span>Day Mode (Terang)</span>
            </button>
          </div>
        </div>

        {/* 5 Color Presets Selector */}
        <div>
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
            2. Pilih 5 Warna Aksen Identitas Fibermedia
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {allAccentPresets.map((preset) => {
              const isSelected = accentPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => setAccentPreset(preset.id)}
                  style={
                    isSelected
                      ? {
                          borderColor: preset.primaryHex,
                          boxShadow: `0 0 14px ${preset.glowRgba}`,
                        }
                      : undefined
                  }
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-left transition cursor-pointer ${subSurfaceClass}`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-5 h-5 rounded-full shrink-0 border border-white/30 shadow-xs"
                      style={{
                        background: `linear-gradient(135deg, ${preset.primaryHex}, ${preset.secondaryHex})`,
                      }}
                    />
                    <div>
                      <p className="text-xs font-extrabold leading-tight">
                        {preset.name}
                      </p>
                      <p className="text-[10px] text-slate-400">{preset.subtitle}</p>
                    </div>
                  </div>
                  {isSelected && (
                    <Check
                      className="w-4 h-4 shrink-0"
                      style={{ color: preset.secondaryHex }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =====================================================================
          KPI SECTION FOR TEKNISI (KPI Individu + KPI Tim Saya)
         ===================================================================== */}
      {currentUser.role === 'teknisi' && (
        <>
          {/* KPI Individu Teknisi */}
          <div className={`rounded-2xl p-4 border space-y-3 ${cardSurfaceClass}`}>
            <div
              className={`flex items-center justify-between pb-2.5 border-b ${
                isDark ? 'border-blue-900/60' : 'border-slate-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <Award
                  className="w-4 h-4"
                  style={{ color: accentConfig.secondaryHex }}
                />
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider">
                    KPI Individu Saya (Bulan Ini)
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Kehadiran {myTechKpi.present_days}/{myTechKpi.work_days} hari kerja
                  </p>
                </div>
              </div>
              <div className="text-right font-mono">
                <span
                  className="text-xl font-extrabold tabular-nums"
                  style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
                >
                  {myTechKpi.total_score}
                </span>
                <span className="text-[10px] text-slate-400 block font-sans font-bold">
                  SKOR PRIBADI
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Kehadiran (Bobot 30%)</span>
                <strong className="text-sm font-mono font-extrabold tabular-nums">
                  {myTechKpi.attendance_rate}%
                </strong>
              </div>
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Step 2 Selesai (30%)</span>
                <strong className="text-sm font-mono font-extrabold tabular-nums">
                  {myTechKpi.phase2_completion_rate}%
                </strong>
              </div>
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Validitas Lokasi ≤50m (20%)</span>
                <strong className="text-sm font-mono font-extrabold text-emerald-400 tabular-nums">
                  {myTechKpi.location_validity_rate}%
                </strong>
              </div>
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Ketepatan Waktu SLA (20%)</span>
                <strong className="text-sm font-mono font-extrabold tabular-nums">
                  {myTechKpi.sla_timeliness_rate}%
                </strong>
              </div>
            </div>
          </div>

          {/* KPI Tim Saya */}
          <div className={`rounded-2xl p-4 border space-y-3 ${cardSurfaceClass}`}>
            <div
              className={`flex items-center justify-between pb-2.5 border-b ${
                isDark ? 'border-blue-900/60' : 'border-slate-100'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users
                  className="w-4 h-4"
                  style={{ color: accentConfig.secondaryHex }}
                />
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider">
                    KPI {myTeamKpi.team_name}
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Total {myTeamKpi.total_tickets} WO diselesaikan bersama
                  </p>
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-xl font-extrabold text-emerald-400 tabular-nums">
                  {myTeamKpi.total_score}
                </span>
                <span className="text-[10px] text-slate-400 block font-sans font-bold">
                  SKOR TIM
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Ketepatan SLA (30%)</span>
                <strong className="text-sm font-mono font-extrabold tabular-nums">
                  {myTeamKpi.sla_ontime_rate}%
                </strong>
              </div>
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Repeat Ticket 7h (25%)</span>
                <strong className="text-sm font-mono font-extrabold text-emerald-400 tabular-nums">
                  {myTeamKpi.repeat_ticket_rate}%
                </strong>
              </div>
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Kualitas Bukti Foto (20%)</span>
                <strong className="text-sm font-mono font-extrabold tabular-nums">
                  {myTeamKpi.proof_quality_rate}%
                </strong>
              </div>
              <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
                <span className="text-[11px] text-slate-400 block">Kepuasan Pelanggan (15%)</span>
                <strong className="text-sm font-mono font-extrabold text-amber-400 tabular-nums">
                  {myTeamKpi.satisfaction_score}/100
                </strong>
              </div>
            </div>
          </div>
        </>
      )}

      {/* =====================================================================
          KPI SECTION FOR SALES (KPI Sales Saya)
         ===================================================================== */}
      {currentUser.role === 'sales' && (
        <div className={`rounded-2xl p-4 border space-y-3 ${cardSurfaceClass}`}>
          <div
            className={`flex items-center justify-between pb-2.5 border-b ${
              isDark ? 'border-blue-900/60' : 'border-slate-100'
            }`}
          >
            <div className="flex items-center gap-2">
              <TrendingUp
                className="w-4 h-4"
                style={{ color: accentConfig.secondaryHex }}
              />
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider">
                  KPI Sales Saya (Bulan Ini)
                </h2>
                <p className="text-[11px] text-slate-400 font-mono">
                  Total {mySalesKpi.total_submissions} pengajuan PSB masuk
                </p>
              </div>
            </div>
            <div className="text-right font-mono">
              <span
                className="text-xl font-extrabold tabular-nums"
                style={{ color: isDark ? accentConfig.secondaryHex : accentConfig.primaryHex }}
              >
                {mySalesKpi.total_score}
              </span>
              <span className="text-[10px] text-slate-400 block font-sans font-bold">
                SKOR SALES
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
              <span className="text-[11px] text-slate-400 block">Konversi Terpasang (30%)</span>
              <strong className="text-sm font-mono font-extrabold text-emerald-400 tabular-nums">
                {mySalesKpi.conversion_rate}%
              </strong>
            </div>
            <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
              <span className="text-[11px] text-slate-400 block">Retensi 3 Bulan (25%)</span>
              <strong className="text-sm font-mono font-extrabold tabular-nums">
                {mySalesKpi.retention_3month_rate}%
              </strong>
            </div>
            <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
              <span className="text-[11px] text-slate-400 block">Bayar Tepat Bulan 1 (20%)</span>
              <strong className="text-sm font-mono font-extrabold tabular-nums">
                {mySalesKpi.ontime_payment_first_month}%
              </strong>
            </div>
            <div className={`p-2.5 rounded-xl border ${subSurfaceClass}`}>
              <span className="text-[11px] text-slate-400 block">Kualitas Data Valid (15%)</span>
              <strong className="text-sm font-mono font-extrabold tabular-nums">
                {mySalesKpi.data_quality_rate}%
              </strong>
            </div>
            <div className={`p-2.5 rounded-xl border col-span-2 flex items-center justify-between ${subSurfaceClass}`}>
              <span className="text-[11px] text-slate-400">Kehadiran Harian (Bobot 10%)</span>
              <strong className="text-sm font-mono font-extrabold tabular-nums">
                {mySalesKpi.attendance_rate}%
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* GPS Location Simulator */}
      <div className={`rounded-2xl p-4 border space-y-3 ${cardSurfaceClass}`}>
        <div
          className={`flex items-center justify-between pb-2 border-b ${
            isDark ? 'border-blue-900/60' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2">
            <MapPin
              className="w-4 h-4"
              style={{ color: accentConfig.secondaryHex }}
            />
            <h3 className="text-xs font-extrabold uppercase tracking-wider">
              Simulator Posisi GPS (Uji Geofence)
            </h3>
          </div>
          <span
            className="font-mono text-xs font-bold tabular-nums"
            style={{ color: accentConfig.secondaryHex }}
          >
            {currentGps.lat !== 0 || currentGps.lng !== 0
              ? `${currentGps.lat.toFixed(5)}, ${currentGps.lng.toFixed(5)} · ±${currentGps.accuracy}m`
              : 'Menunggu GPS...'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
          <button
            type="button"
            onClick={() => setGpsSimulationMode('office_valid')}
            className={`p-2 rounded-xl border text-left transition cursor-pointer ${
              gpsSimulationMode === 'office_valid'
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-bold'
                : subSurfaceClass
            }`}
          >
            Di Kantor (12m · Sah)
          </button>
          <button
            type="button"
            onClick={() => setGpsSimulationMode('office_outside')}
            className={`p-2 rounded-xl border text-left transition cursor-pointer ${
              gpsSimulationMode === 'office_outside'
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-300 font-bold'
                : subSurfaceClass
            }`}
          >
            Luar Kantor (180m)
          </button>
          <button
            type="button"
            onClick={() => setGpsSimulationMode('customer_valid')}
            className={`p-2 rounded-xl border text-left transition cursor-pointer ${
              gpsSimulationMode === 'customer_valid'
                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 font-bold'
                : subSurfaceClass
            }`}
          >
            Di Rumah Pelanggan (6m)
          </button>
          <button
            type="button"
            onClick={() => setGpsSimulationMode('real_device')}
            className={`p-2 rounded-xl border text-left transition cursor-pointer ${
              gpsSimulationMode === 'real_device'
                ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 font-bold'
                : subSurfaceClass
            }`}
          >
            Sensor GPS Asli HP
          </button>
        </div>
      </div>

      {/* Offline Outbox & Logout Protection */}
      <div className={`rounded-2xl p-4 border space-y-2.5 ${cardSurfaceClass}`}>
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Database
              className="w-4 h-4"
              style={{ color: accentConfig.secondaryHex }}
            />
            <span className="font-extrabold">Antrean Offline (Outbox)</span>
          </div>
          <span className="font-mono text-slate-400 tabular-nums">
            {offlineQueue.length} antrean
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            onClick={onOpenOutbox}
            className={`py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${subSurfaceClass}`}
          >
            Lihat Antrean Outbox
          </button>
          <button
            onClick={handleLogoutAttempt}
            className="py-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-xs font-bold text-rose-400 hover:bg-rose-500/25 transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar Akun
          </button>
        </div>
      </div>
    </div>
  );
};
