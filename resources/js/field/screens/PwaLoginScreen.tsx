import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  RefreshCw,
  AlertCircle,
  Smartphone,
  Laptop,
  ArrowRight,
  ShieldCheck,
  Zap,
  MapPin,
  Camera,
  Download,
  CheckCircle2,
  X,
  MoreVertical,
} from 'lucide-react';

export const PwaLoginScreen: React.FC = () => {
  const { login, deviceUuid, accentConfig, allUsers, showToast, logoutReason, clearLogoutReason } = useApp();
  const {
    isInstalled,
    isIOS,
    install,
    showAndroidGuide,
    setShowAndroidGuide,
    showIOSGuide,
    setShowIOSGuide,
  } = usePWAInstall();

  const [loginInput, setLoginInput] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Prefill dari query string ?login= jika dialihkan dari portal login web
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const prefillLogin = params.get('login');
      if (prefillLogin) {
        setLoginInput(prefillLogin);
      }
    } catch {
      // Abaikan jika tidak didukung
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!loginInput.trim() || !password) {
      setErrorMessage('Email atau username serta kata sandi wajib diisi.');
      return;
    }

    setErrorMessage('');
    setIsLoading(true);

    try {
      const res = await login(loginInput.trim(), password, rememberMe);
      if (!res.success) {
        setErrorMessage(res.error || 'Kredensial login tidak sesuai atau akun tidak aktif.');
      } else {
        showToast('Login berhasil. Sesi PWA aktif.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Terjadi kesalahan sistem saat memproses login.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-[#061126] to-[#040A18] text-slate-100 flex flex-col justify-center px-4 py-8 relative overflow-hidden select-none">
      {/* Background Optical Node Glow */}
      <div className="absolute inset-0 pointer-events-none opacity-25">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="fieldGlow" cx="50%" cy="30%" r="50%">
              <stop offset="0%" stopColor={accentConfig.primaryHex} stopOpacity="0.35" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="50%" cy="20%" r="280" fill="url(#fieldGlow)" />
          <g stroke="#0369a1" strokeWidth="1" strokeDasharray="4,6" opacity="0.4">
            <line x1="50" y1="120" x2="200" y2="280" />
            <line x1="200" y1="280" x2="380" y2="200" />
            <line x1="380" y1="200" x2="520" y2="350" />
          </g>
        </svg>
      </div>

      <div className="max-w-md w-full mx-auto relative z-10 space-y-5">
        {/* Brand Wordmark & PWA Header */}
        <div className="text-center space-y-2">
          <img
            src="/logo-fibermedia-play.png"
            alt="Fibermedia Play"
            className="h-10 sm:h-11 mx-auto object-contain drop-shadow-md mb-2"
          />
          <div className="flex items-center justify-center gap-1.5">
            <span
              className="text-[10px] px-2.5 py-0.5 rounded-md font-mono font-bold tracking-wider uppercase border"
              style={{
                color: accentConfig.secondaryHex,
                backgroundColor: `${accentConfig.primaryHex}20`,
                borderColor: `${accentConfig.primaryHex}60`,
              }}
            >
              OPERASIONAL LAPANGAN PWA
            </span>
          </div>
        </div>

        {/* Main Login Card */}
        <div className="bg-[#08152E]/90 border border-blue-900/60 rounded-3xl p-6 sm:p-7 shadow-2xl backdrop-blur-xl space-y-4">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-white">
              Masuk ke Akun
            </h2>
            <p className="text-xs text-slate-400">
              Gunakan email atau nama pengguna yang telah terdaftar.
            </p>
          </div>

          {logoutReason && (
            <div
              role="status"
              className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-200 text-xs flex items-center justify-between gap-2 animate-in fade-in-0 duration-150"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>{logoutReason}</span>
              </div>
              <button
                type="button"
                onClick={clearLogoutReason}
                className="text-amber-300/80 hover:text-amber-200 p-0.5 cursor-pointer"
                aria-label="Tutup pesan"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300 text-xs flex items-center gap-2.5 animate-in fade-in-0 duration-150"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Email atau Username <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  value={loginInput}
                  onChange={(e) => {
                    setLoginInput(e.target.value);
                    if (errorMessage) setErrorMessage('');
                    if (logoutReason) clearLogoutReason();
                  }}
                  placeholder="teknisi.a1@fibermedia.test atau username"
                  className="w-full bg-[#050C1B]/80 border border-blue-900/70 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-colors"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Kata Sandi <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="••••••••"
                  className="w-full bg-[#050C1B]/80 border border-blue-900/70 rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-200"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer text-[11px] sm:text-xs">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-blue-900 bg-slate-950 text-cyan-500 focus:ring-cyan-500"
                />
                <span>Ingat sesi perangkat ini</span>
              </label>
              <span className="text-[10px] text-slate-500">Maks. 2 perangkat</span>
            </div>

            {/* DUA TOMBOL MASUK: ATAS BAWAH (STACKED VERTICALLY) */}
            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full font-bold py-3 px-4 rounded-xl shadow-lg flex items-center justify-center gap-2 text-xs sm:text-sm transition-all disabled:opacity-50 cursor-pointer text-slate-950"
                style={{
                  background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                  boxShadow: `0 8px 20px -4px ${accentConfig.glowRgba}`,
                }}
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Sesi Lapangan...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk ke PWA</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => (window.location.href = '/login')}
                className="w-full bg-[#050C1B]/90 hover:bg-[#091530] border border-blue-800/80 text-slate-300 hover:text-white font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-xs transition cursor-pointer"
              >
                <Laptop className="w-4 h-4 text-sky-400" />
                <span>Masuk Portal Web Administrator</span>
              </button>
            </div>
          </form>

          {/* Device Binding & Node Info (PRD Security) */}
          <div className="pt-2 border-t border-blue-900/60 flex items-center justify-between text-[10px] text-slate-400">
            <div className="flex items-center gap-1.5 truncate">
              <Smartphone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">
                ID Perangkat: <span className="font-mono text-slate-300">{deviceUuid.substring(0, 16)}...</span>
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0 text-emerald-400 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Sanctum 1 Sesi</span>
            </div>
          </div>
        </div>

        {/* ATURAN USER: Kartu Unduh Aplikasi Android di Halaman Login PWA */}
        {!isInstalled ? (
          <div className="bg-[#08152E]/90 border border-cyan-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl backdrop-blur-xl space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-400 shadow-md">
                <Download className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-white">Unduh Aplikasi Android</h3>
                  <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold uppercase">
                    PWA / APK
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Pasang langsung di layar HP untuk akses cepat tanpa browser & menerima notifikasi tugas lapangan.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => install()}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-md flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Pasang Aplikasi di HP Android</span>
            </button>
          </div>
        ) : (
          <div className="bg-[#08152E]/80 border border-emerald-500/30 rounded-2xl p-3 flex items-center justify-center gap-2 text-xs text-emerald-400 font-semibold shadow-inner">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Aplikasi Android Resmi Terpasang (Mode Mandiri PWA)</span>
          </div>
        )}
      </div>

      {/* Modal Panduan Pemasangan Android */}
      {showAndroidGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-[#08152E] border border-cyan-500/40 p-6 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-blue-900/60">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-cyan-400" />
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Pasang di HP Android
                </h3>
              </div>
              <button
                onClick={() => setShowAndroidGuide(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs text-slate-300 leading-relaxed">
              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-bold text-cyan-300 border border-cyan-500/40 text-[11px]">
                  1
                </span>
                <p>
                  Tekan ikon menu titik tiga (<MoreVertical className="w-3.5 h-3.5 inline text-cyan-400" />) di pojok kanan atas browser Google Chrome.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-bold text-cyan-300 border border-cyan-500/40 text-[11px]">
                  2
                </span>
                <p>
                  Pilih menu <strong>"Pasang Aplikasi"</strong> atau <strong>"Tambahkan ke Layar Utama" (Add to Home screen)</strong>.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-bold text-cyan-300 border border-cyan-500/40 text-[11px]">
                  3
                </span>
                <p>
                  Tekan <strong>"Pasang" / "Install"</strong>. Aplikasi Fibermedia Field akan langsung terpasang di HP layaknya aplikasi Android asli.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowAndroidGuide(false)}
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110 transition cursor-pointer shadow-lg"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}

      {/* Modal Panduan Pemasangan iOS */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-[#08152E] border border-cyan-500/40 p-6 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-blue-900/60">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-cyan-400" />
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Pasang di iPhone / iPad
                </h3>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs text-slate-300 leading-relaxed">
              <p className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-bold text-cyan-300 border border-cyan-500/40 text-[11px]">1</span>
                <span>Tekan tombol <strong>Share</strong> (ikon kotak dengan panah ke atas) pada bilah menu Safari.</span>
              </p>
              <p className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-bold text-cyan-300 border border-cyan-500/40 text-[11px]">2</span>
                <span>Gulir ke bawah lalu pilih menu <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</span>
              </p>
              <p className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-bold text-cyan-300 border border-cyan-500/40 text-[11px]">3</span>
                <span>Tekan <strong>Tambah (Add)</strong> di pojok kanan atas untuk menyelesaikan pemasangan.</span>
              </p>
            </div>

            <button
              onClick={() => setShowIOSGuide(false)}
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110 transition cursor-pointer shadow-lg"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
