import React, { useState, useEffect } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Smartphone, X, ShieldCheck, CheckCircle2, MoreVertical } from 'lucide-react';

export const PwaBrowserInstallPrompt: React.FC = () => {
  const {
    isInstalled,
    isIOS,
    install,
    showAndroidGuide,
    setShowAndroidGuide,
    showIOSGuide,
    setShowIOSGuide,
  } = usePWAInstall();

  const [isDismissed, setIsDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('pwa_browser_popup_dismissed') === '1';
  });

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      sessionStorage.setItem('pwa_browser_popup_dismissed', '1');
    } catch {
      // Abaikan
    }
  };

  // ATURAN USER: Jika sudah diunduh/terpasang di aplikasi (mode standalone), popup WAJIB HILANG!
  if (isInstalled || isDismissed) {
    return null;
  }

  return (
    <>
      {/* Floating Bottom Card / Popup saat dibuka via Browser Web */}
      <aside
        aria-label="Prompt Pemasangan Aplikasi PWA"
        className="fixed bottom-3 inset-x-3 sm:left-auto sm:right-4 sm:bottom-4 sm:max-w-md z-50 animate-in fade-in slide-in-from-bottom-4 duration-300 pointer-events-auto"
      >
        <div className="relative overflow-hidden rounded-2xl bg-[#061126]/95 border border-cyan-500/40 p-4 shadow-[0_12px_40px_-6px_rgba(0,0,0,0.8)] backdrop-blur-xl text-white">
          {/* Cyan Glow Accent */}
          <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent pointer-events-none" />

          {/* Tombol Silang (Tutup Popup) */}
          <button
            type="button"
            onClick={handleDismiss}
            className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition cursor-pointer"
            title="Tutup Popup"
            aria-label="Tutup Popup"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-3 pr-6">
            <img
              src="/logo-fibermedia-play.png"
              alt="Fibermedia Play"
              className="w-10 h-10 object-contain rounded-xl p-1 bg-white/5 border border-cyan-500/30 shrink-0"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-xs sm:text-sm font-bold text-white">
                  Pasang Aplikasi Lapangan
                </h4>
                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold uppercase">
                  Android & iOS
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                Pasang di HP untuk akses tanpa browser, nada dering panggilan tugas, dan performa lebih cepat.
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2 pt-2 border-t border-blue-900/40">
            <button
              type="button"
              onClick={() => install()}
              className="flex-1 py-2 px-3 rounded-xl font-bold text-xs bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 shadow-md flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Pasang Sekarang</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="py-2 px-3 rounded-xl font-medium text-xs bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-700/60 transition cursor-pointer"
            >
              Nanti Saja
            </button>
          </div>
        </div>
      </aside>

      {/* Modal Panduan Android */}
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
                  Tekan <strong>"Pasang" / "Install"</strong>. Aplikasi Fibermedia Field akan langsung muncul di beranda HP Anda layaknya aplikasi Android asli.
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

      {/* Modal Panduan iOS Safari */}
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
    </>
  );
};

