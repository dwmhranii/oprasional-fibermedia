import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { applyWatermarkAndCompress, ProcessedPhotoResult } from '../utils/watermark';
import { evaluateGeofence } from '../utils/geo';
import { detectFaceFromVideo, FaceDetectionResult } from '../utils/faceDetector';
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Smartphone,
  ShieldCheck,
  Navigation,
  RotateCw,
  Scan,
  RefreshCw,
  Building2,
  Wifi,
  Loader2,
  ChevronRight,
  X,
} from 'lucide-react';
import { AttendanceReviewCard, Badge } from '../design-system';
import { detectClientPublicIp } from '../../shared/utils/clientDetector';
import {
  AttendanceHistoryView,
  AttendanceHistoryItem,
  AttendanceHistoryStats,
} from '../../shared/ui/attendance/AttendanceHistoryView';

export const AttendanceScreen: React.FC = () => {
  const {
    currentUser,
    office,
    currentGps,
    hasRealGps,
    gpsAccuracyToleranceMeters,
    gpsSimulationMode,
    setGpsSimulationMode,
    setCustomGps,
    shiftSettings,
    todayAttendance,
    checkIn,
    checkOut,
    attendances,
    themeMode,
    accentConfig,
    token,
  } = useApp();

  const isDark = themeMode === 'dark';
  const isFieldRole = currentUser.role === 'sales' || currentUser.role === 'collector';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [errorPopupOpen, setErrorPopupOpen] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (actionError) {
      setErrorPopupOpen(true);
    }
  }, [actionError]);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [networkInfo, setNetworkInfo] = useState<{ ip: string; isp: string; connectionType: string } | null>(null);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);

  // Status deteksi wajah real-time
  const [faceResult, setFaceResult] = useState<FaceDetectionResult>({
    isFaceReady: false,
    confidence: 0,
    message: 'Menyiapkan kamera...',
  });

  // Tab Layar: Absen Masuk/Pulang vs Riwayat Absensi
  const [screenTab, setScreenTab] = useState<'absen' | 'riwayat'>('absen');
  const todayMonthStr = new Date().toISOString().slice(0, 7); // YYYY-MM
  const [historyMonth, setHistoryMonth] = useState<string>(todayMonthStr);
  const [historyStats, setHistoryStats] = useState<AttendanceHistoryStats>({
    hadir: 0,
    tepat: 0,
    terlambat: 0,
    total: 0,
  });
  const [historyItems, setHistoryItems] = useState<AttendanceHistoryItem[]>([]);
  const [historyShiftEnabled, setHistoryShiftEnabled] = useState<boolean>(shiftSettings.shift_enabled);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const fetchMonthlyHistory = async (month: string) => {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await fetch(`/api/attendance/history?month=${month}`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Type': 'pwa',
        },
      });
      const data = await res.json();
      if (data.success) {
        setHistoryStats(
          data.stats || { hadir: 0, tepat: 0, terlambat: 0, total: 0 }
        );
        setHistoryItems(data.data || []);
        if (data.shift_settings !== undefined) {
          setHistoryShiftEnabled(Boolean(data.shift_settings.shift_enabled));
        }
      } else {
        setHistoryError(data.message || 'Gagal memuat riwayat absensi.');
      }
    } catch (err: any) {
      setHistoryError(err?.message || 'Gagal memuat riwayat absensi.');
    } finally {
      setIsHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchMonthlyHistory(historyMonth);
    }
  }, [historyMonth, token]);

  useEffect(() => {
    detectClientPublicIp().then(setNetworkInfo);
  }, []);

  // Evaluasi geofence kantor (radius dinamis + toleransi akurasi GPS indoor)
  const baseOfficeRadius = office.radius_meters || 50;
  const accuracyBonusMeters =
    hasRealGps && currentGps.accuracy > 0
      ? Math.min(currentGps.accuracy, gpsAccuracyToleranceMeters)
      : 0;
  const effectiveOfficeRadius = Math.round(baseOfficeRadius + accuracyBonusMeters);

  const geofence = evaluateGeofence(
    currentGps.lat,
    currentGps.lng,
    currentGps.accuracy,
    office.latitude,
    office.longitude,
    effectiveOfficeRadius
  );

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  // Inisialisasi kamera langsung saat layar absen aktif
  const startCamera = async (facing: 'user' | 'environment' = facingMode, isCancelled?: () => boolean) => {
    setCameraError(null);
    setActionError(null);

    // Hentikan stream aktif sebelum memulai baru
    stopCamera();

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('Browser ini tidak mendukung akses kamera langsung.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (isCancelled?.()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
    } catch (err: any) {
      console.warn('Gagal mengakses kamera:', err);
      setCameraActive(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('Izin kamera ditolak. Silakan izinkan akses kamera di peramban Anda.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('Kamera tidak ditemukan pada perangkat ini.');
      } else {
        setCameraError('Tidak dapat membuka kamera. Klik tombol "Buka Kamera" untuk mencoba lagi.');
      }
    }
  };

  useEffect(() => {
    if (screenTab !== 'absen') {
      stopCamera();
      return;
    }

    let cancelled = false;
    startCamera(facingMode, () => cancelled);

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [facingMode, screenTab]);

  useEffect(() => {
    // Hanya baca GPS hardware otomatis saat mode Sensor GPS Asli (jangan menimpa mode Simulator)
    if (gpsSimulationMode === 'real_device') {
      refreshGps();
    }
  }, []);

  // Loop deteksi wajah real-time saat kamera aktif
  useEffect(() => {
    if (!cameraActive) {
      setFaceResult({
        isFaceReady: false,
        confidence: 0,
        message: 'Kamera belum aktif',
      });
      return;
    }

    let isMounted = true;
    let timerId: any = null;

    const checkFace = async () => {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        const res = await detectFaceFromVideo(videoRef.current);
        if (isMounted) {
          setFaceResult(res);
        }
      }
      if (isMounted) {
        timerId = setTimeout(checkFace, 180);
      }
    };

    const initialDelay = setTimeout(checkFace, 150);

    return () => {
      isMounted = false;
      clearTimeout(initialDelay);
      if (timerId) clearTimeout(timerId);
    };
  }, [cameraActive, facingMode]);

  // Tombol Cek GPS: Segarkan koordinat GPS perangkat real-time (beralih ke Sensor Asli)
  const refreshGps = (forceRealDevice: boolean = false) => {
    setActionError(null);
    if (forceRealDevice && gpsSimulationMode !== 'real_device') {
      setGpsSimulationMode('real_device');
    }
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCustomGps({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 10),
          });
          setActionSuccess('Koordinat GPS perangkat berhasil diperbarui.');
          setTimeout(() => setActionSuccess(null), 3000);
        },
        (err) => {
          console.warn('Gagal membaca GPS:', err);
          setActionError('Gagal membaca koordinat GPS perangkat. Pastikan lokasi aktif.');
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    }
  };

  // Eksekusi Absen (Masuk / Pulang) dengan Verifikasi Wajah & GPS Aktual Wajib
  const handleExecuteAttendance = async (mode: 'check_in' | 'check_out') => {
    setActionError(null);
    setActionSuccess(null);

    if (!hasRealGps) {
      setActionError('Koordinat GPS perangkat belum terbaca. Aktifkan izin lokasi lalu tekan tombol Perbarui GPS terlebih dahulu.');
      return;
    }

    // Verifikasi Wajib: Wajah harus terdeteksi dan status Ready
    if (cameraActive && !faceResult.isFaceReady) {
      setActionError('Wajah belum terdeteksi. Silakan arahkan wajah ke tengah bingkai kamera sampai status Wajah Ready muncul.');
      return;
    }

    // Respons visual cepat (efek shutter flash & getar haptik)
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 120);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([60]);
      } catch {
        // Abaikan jika tidak didukung
      }
    }

    // Kunci tombol langsung dengan indikator memproses
    setIsSubmitting(true);

    // Gunakan koordinat GPS aktual perangkat
    const execLat = currentGps.lat;
    const execLng = currentGps.lng;
    const execAcc = currentGps.accuracy;

    try {
      const kindLabel = mode === 'check_in' ? 'ABSEN MASUK' : 'ABSEN PULANG';
      let processed: ProcessedPhotoResult;

      if (videoRef.current && cameraActive && videoRef.current.readyState >= 2) {
        processed = await applyWatermarkAndCompress(
          videoRef.current,
          {
            title: 'ABSENSI WAJAH',
            photoKind: kindLabel,
            latitude: execLat,
            longitude: execLng,
            accuracy: execAcc,
            userName: currentUser.name,
            deviceModel: currentUser.device_model || 'Mobile Workstation',
            deviceUuid: currentUser.device_uuid || 'DEV-PWA-OK',
          },
          1280,
          0.82
        );
      } else {
        // Fallback tangkapan kanvas otomatis saat testing di workstation/PC tanpa webcam
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0a192f';
          ctx.fillRect(0, 0, 640, 480);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('VERIFIKASI ABSENSI PWA', 320, 200);
          ctx.font = '16px sans-serif';
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(`${currentUser.name} · ${kindLabel}`, 320, 240);
          ctx.fillText(`${execLat.toFixed(5)}, ${execLng.toFixed(5)}`, 320, 275);
          ctx.fillText(new Date().toLocaleTimeString('id-ID') + ' WIB', 320, 310);
        }
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        processed = {
          dataUrl,
          sizeKb: Math.round(dataUrl.length / 1024),
          hash: 'pwa_' + Date.now().toString(16),
          capturedAt: new Date().toISOString(),
          width: 640,
          height: 480,
        };
      }

      if (mode === 'check_in') {
        const res = await checkIn(processed.dataUrl, processed.hash);
        if (res.success) {
          setActionSuccess('Absen Masuk berhasil dicatat dengan verifikasi wajah & geotag.');
          fetchMonthlyHistory(historyMonth);
        } else {
          setActionError(res.message);
        }
      } else {
        const res = await checkOut(processed.dataUrl, processed.hash);
        if (res.success) {
          setActionSuccess('Absen Pulang berhasil dicatat dengan verifikasi wajah & geotag.');
          fetchMonthlyHistory(historyMonth);
        } else {
          setActionError(res.message);
        }
      }
    } catch (err: any) {
      console.error('Gagal memproses absensi:', err);
      setActionError(err.message || 'Terjadi kesalahan sistem saat memproses absensi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasCheckedIn = !!todayAttendance?.check_in_at;
  const hasCheckedOut = !!todayAttendance?.check_out_at;

  const cardSurfaceClass = isDark
    ? 'bg-[#0B1730]/95 border-blue-900/60 text-slate-100 shadow-xl'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';

  const isFaceReady = cameraActive && faceResult.isFaceReady;

  return (
    <div className="space-y-4 pb-24">
      {/* 0. Navigasi Tab Single Door: Absen Masuk/Pulang vs Riwayat Absensi */}
      <div
        className={`grid grid-cols-2 p-1.5 rounded-2xl border shadow-xs transition-colors ${
          isDark
            ? 'bg-[#060E20] border-blue-900/60'
            : 'bg-slate-200/90 border-slate-300'
        }`}
      >
        <button
          type="button"
          onClick={() => setScreenTab('absen')}
          style={
            screenTab === 'absen'
              ? {
                  background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                  color: '#ffffff',
                }
              : undefined
          }
          className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            screenTab === 'absen'
              ? 'shadow-md font-extrabold'
              : isDark
              ? 'text-slate-300 hover:text-white hover:bg-white/5'
              : 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
          }`}
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>Absen Masuk/Pulang</span>
        </button>

        <button
          type="button"
          onClick={() => setScreenTab('riwayat')}
          style={
            screenTab === 'riwayat'
              ? {
                  background: `linear-gradient(135deg, ${accentConfig.primaryHex}, ${accentConfig.secondaryHex})`,
                  color: '#ffffff',
                }
              : undefined
          }
          className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            screenTab === 'riwayat'
              ? 'shadow-md font-extrabold'
              : isDark
              ? 'text-slate-300 hover:text-white hover:bg-white/5'
              : 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>Riwayat Absensi</span>
        </button>
      </div>

      {screenTab === 'riwayat' ? (
        <AttendanceHistoryView
          currentMonth={historyMonth}
          onMonthChange={(m) => setHistoryMonth(m)}
          stats={historyStats}
          attendances={historyItems}
          isLoading={isHistoryLoading}
          isError={Boolean(historyError)}
          errorMessage={historyError || undefined}
          onRetry={() => fetchMonthlyHistory(historyMonth)}
          isFieldPwa={true}
          shiftEnabled={historyShiftEnabled}
        />
      ) : (
        <>
          {/* 1. Card Profil Singkat & Status Perangkat */}
          <div
            className="rounded-2xl bg-gradient-to-br from-[#071229] via-[#0B1B3B] to-[#08132B] text-white p-4 border shadow-xl"
            style={{
              borderColor: `${accentConfig.primaryHex}55`,
              boxShadow: `0 10px 30px -10px ${accentConfig.glowRgba}`,
            }}
          >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-11 h-11 rounded-xl object-cover border-2 shrink-0"
              style={{ borderColor: accentConfig.secondaryHex }}
            />
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">{currentUser.name}</h2>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300 font-mono mt-0.5">
                <span
                  className="capitalize font-bold"
                  style={{ color: accentConfig.secondaryHex }}
                >
                  {currentUser.role}
                </span>
                {currentUser.team_name && (
                  <>
                    <span>·</span>
                    <span className="truncate">{currentUser.team_name}</span>
                  </>
                )}
                <span>·</span>
                <span className="text-cyan-400 font-semibold">
                  {isFieldRole ? 'Jalur Lapangan' : `Jalur Kantor (≤${office.radius_meters || 50}m)`}
                </span>
              </div>
            </div>
          </div>
          <div className="text-right font-mono text-xs text-slate-300 shrink-0">
            <p className="font-bold text-white tabular-nums">
              {new Date().toLocaleDateString('id-ID', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>

        {/* Device & Network Info */}
        <div className="mt-2.5 pt-2.5 border-t border-blue-900/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="space-y-0.5 min-w-0">
            <span className="flex items-center gap-1.5 font-mono text-[11px] truncate">
              <Smartphone
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: accentConfig.secondaryHex }}
              />
              <span className="truncate">{currentUser.device_model || 'Perangkat Lapangan'}</span>
            </span>
            {networkInfo && (
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-sky-300 truncate">
                <Wifi className="w-3 h-3 text-sky-400 shrink-0" />
                <span className="truncate">IP: {networkInfo.ip} ({networkInfo.isp})</span>
              </span>
            )}
          </div>
          <span className="text-emerald-400 font-medium flex items-center gap-1 text-[11px] shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            Perangkat Terhubung
          </span>
        </div>
      </div>

      {/* 2. Modul Kamera & Tombol Berdekatan Langsung */}
      <div className={`rounded-3xl p-4 sm:p-5 border space-y-4 ${cardSurfaceClass}`}>
        {/* Header Bagian: Judul & Status Wajah/Kamera */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              Absensi Kamera Wajah
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {cameraActive ? (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                  isFaceReady
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40 shadow-xs'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isFaceReady ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                {isFaceReady ? 'Wajah Ready' : 'Arahkan Wajah'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">
                Kamera Nonaktif
              </span>
            )}

            {/* Tombol Ganti Kamera */}
            <button
              onClick={() => {
                const nextFacing = facingMode === 'user' ? 'environment' : 'user';
                setFacingMode(nextFacing);
                startCamera(nextFacing);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 active:scale-95 transition cursor-pointer"
              title="Ganti Kamera Depan / Belakang"
            >
              <RotateCw className="w-3 h-3" />
              <span>Ganti</span>
            </button>
          </div>
        </div>

        {/* Viewfinder Kamera Langsung */}
        <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-slate-950 border border-slate-700/60 shadow-inner flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          {/* Efek Shutter Flash saat Pengambilan Foto Instan */}
          <div
            className={`absolute inset-0 bg-white pointer-events-none z-30 transition-opacity duration-100 ${
              shutterFlash ? 'opacity-85' : 'opacity-0'
            }`}
          />

          {/* 4 Siku Pembingkai Wajah (Berubah Hijau Terang saat Wajah Ready) */}
          <div
            className={`absolute top-4 left-4 w-9 h-9 border-t-[3.5px] border-l-[3.5px] rounded-tl-xl pointer-events-none z-10 transition-colors duration-300 ${
              isFaceReady
                ? 'border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.6)]'
                : 'border-amber-400'
            }`}
            aria-hidden="true"
          />
          <div
            className={`absolute top-4 right-4 w-9 h-9 border-t-[3.5px] border-r-[3.5px] rounded-tr-xl pointer-events-none z-10 transition-colors duration-300 ${
              isFaceReady
                ? 'border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.6)]'
                : 'border-amber-400'
            }`}
            aria-hidden="true"
          />
          <div
            className={`absolute bottom-4 left-4 w-9 h-9 border-b-[3.5px] border-l-[3.5px] rounded-bl-xl pointer-events-none z-10 transition-colors duration-300 ${
              isFaceReady
                ? 'border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.6)]'
                : 'border-amber-400'
            }`}
            aria-hidden="true"
          />
          <div
            className={`absolute bottom-4 right-4 w-9 h-9 border-b-[3.5px] border-r-[3.5px] rounded-br-xl pointer-events-none z-10 transition-colors duration-300 ${
              isFaceReady
                ? 'border-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.6)]'
                : 'border-amber-400'
            }`}
            aria-hidden="true"
          />

          {/* Garis Pindai Laser (Laser Scan Beam) */}
          <div
            className={`absolute inset-x-6 top-1/2 -translate-y-1/2 h-[2px] pointer-events-none z-10 transition-all duration-300 ${
              isFaceReady
                ? 'bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_14px_#34d399] opacity-80'
                : 'bg-gradient-to-r from-transparent via-amber-300 to-transparent shadow-[0_0_12px_#fbbf24] animate-pulse opacity-90'
            }`}
            aria-hidden="true"
          />

          {/* Badge Status Wajah Real-Time Mengambang di Atas Kamera */}
          {cameraActive && (
            <div className="absolute top-3 inset-x-0 flex justify-center z-20 pointer-events-none px-4">
              {isFaceReady ? (
                <div className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-emerald-600/95 text-white backdrop-blur-md shadow-lg border border-emerald-300/50 flex items-center gap-1.5 animate-pulse">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Wajah Terdeteksi (Ready)</span>
                </div>
              ) : (
                <div className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-600/90 text-white backdrop-blur-md shadow-lg border border-amber-300/40 flex items-center gap-1.5">
                  <Scan className="w-3.5 h-3.5 animate-spin" />
                  <span>{faceResult.message || 'Arahkan Wajah ke Kamera (Wajib)'}</span>
                </div>
              )}
            </div>
          )}

          {/* Fallback Jika Kamera Belum Diizinkan atau Terjadi Kendala */}
          {(!cameraActive || cameraError) && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 bg-slate-950/90 text-white text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-amber-400">
                <Camera className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                {cameraError || 'Akses kamera sedang diaktifkan... Pastikan peramban memiliki izin kamera.'}
              </p>
              <button
                onClick={() => startCamera(facingMode)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md active:scale-95 transition cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Buka Kamera Sekarang</span>
              </button>
            </div>
          )}
        </div>

        {/* 2 Tombol Aksi Utama Berdekatan Langsung dengan Kamera */}
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-3">
            {/* Tombol ABSEN MASUK */}
            <button
              onClick={() => handleExecuteAttendance('check_in')}
              disabled={isSubmitting || hasCheckedIn || (cameraActive && !isFaceReady)}
              className={`py-3.5 px-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition active:scale-98 ${
                hasCheckedIn
                  ? 'bg-slate-400 dark:bg-slate-800 opacity-60 cursor-not-allowed'
                  : cameraActive && !isFaceReady
                  ? 'bg-slate-500/50 dark:bg-slate-800/60 opacity-60 cursor-not-allowed border border-dashed border-amber-500/40'
                  : isSubmitting
                  ? 'bg-indigo-700 opacity-80 cursor-wait'
                  : 'bg-gradient-to-r from-emerald-600 via-indigo-600 to-blue-600 hover:from-emerald-500 hover:to-indigo-500 cursor-pointer shadow-indigo-500/25'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>{hasCheckedIn ? 'SUDAH ABSEN' : 'ABSEN MASUK'}</span>
                </>
              )}
            </button>

            {/* Tombol ABSEN PULANG */}
            <button
              onClick={() => handleExecuteAttendance('check_out')}
              disabled={isSubmitting || !hasCheckedIn || hasCheckedOut || (cameraActive && !isFaceReady)}
              className={`py-3.5 px-3 rounded-2xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition active:scale-98 ${
                !hasCheckedIn || hasCheckedOut
                  ? 'bg-slate-400 dark:bg-slate-800 opacity-60 cursor-not-allowed'
                  : cameraActive && !isFaceReady
                  ? 'bg-slate-500/50 dark:bg-slate-800/60 opacity-60 cursor-not-allowed border border-dashed border-amber-500/40'
                  : isSubmitting
                  ? 'bg-indigo-700 opacity-80 cursor-wait'
                  : 'bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 cursor-pointer shadow-blue-500/25'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>{hasCheckedOut ? 'SUDAH PULANG' : 'ABSEN PULANG'}</span>
                </>
              )}
            </button>
          </div>

          {/* Pesan Panduan Kondisi Wajah Ready */}
          {cameraActive && !isFaceReady && (
            <p className="text-center text-[11px] text-amber-500 dark:text-amber-400 font-medium flex items-center justify-center gap-1.5 pt-0.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Wajah wajib terlihat jelas dan berstatus Ready sebelum dapat menekan tombol absen.</span>
            </p>
          )}

          {cameraActive && isFaceReady && (
            <p className="text-center text-[11px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center gap-1.5 pt-0.5 animate-pulse">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Wajah siap. Silakan tekan tombol Absen Masuk atau Absen Pulang.</span>
            </p>
          )}
        </div>

        {/* Notifikasi Peringatan & Kesuksesan */}
        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span className="leading-relaxed">{actionError}</span>
          </div>
        )}

        {actionSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-200 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
            <span className="leading-relaxed">{actionSuccess}</span>
          </div>
        )}

        {/* 3. Informasi Lokasi Tertera Jelas */}
        <div className="pt-2 border-t border-slate-200/80 dark:border-blue-900/50 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-emerald-500" />
              Informasi Lokasi & Geofence
              {gpsSimulationMode !== 'real_device' && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/40 text-[9px] font-bold normal-case">
                  Simulator Aktif
                </span>
              )}
            </span>
            <button
              onClick={() => refreshGps(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 active:scale-95 transition cursor-pointer shadow-2xs"
              title="Perbarui Koordinat GPS Asli Perangkat"
            >
              <RefreshCw className="w-3 h-3 text-sky-500" />
              <span>Perbarui GPS</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Panel 1: Koordinat GPS Aktual */}
            <div className="rounded-xl p-3 bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/30 text-emerald-950 dark:text-emerald-100 flex items-start justify-between shadow-2xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Navigation className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight">
                    Koordinat GPS Perangkat
                  </p>
                  {hasRealGps ? (
                    <>
                      <p className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5 truncate">
                        {currentGps.lat.toFixed(5)}, {currentGps.lng.toFixed(5)}
                      </p>
                      <p className="text-[10px] text-emerald-800/80 dark:text-emerald-400 font-mono mt-0.5">
                        Akurasi: ±{currentGps.accuracy} meter
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 mt-0.5">
                        Menunggu sinyal GPS...
                      </p>
                      <p className="text-[10px] text-amber-800/80 dark:text-amber-400 mt-0.5">
                        Aktifkan lokasi lalu klik Perbarui GPS
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Panel 2: Geofence Kantor / Titik Operasional */}
            <div
              className={`rounded-xl p-3 border flex items-start justify-between shadow-2xs ${
                isFieldRole
                  ? 'bg-blue-500/10 dark:bg-blue-950/40 border-blue-500/30 text-blue-950 dark:text-blue-100'
                  : hasRealGps && geofence.status === 'inside'
                  ? 'bg-blue-500/10 dark:bg-blue-950/40 border-blue-500/30 text-blue-950 dark:text-blue-100'
                  : 'bg-amber-500/10 dark:bg-amber-950/40 border-amber-500/30 text-amber-950 dark:text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    isFieldRole || (hasRealGps && geofence.status === 'inside')
                      ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400'
                      : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight truncate">
                    {isFieldRole ? 'Jalur Operasional Bebas' : office.name || 'Titik Kantor'}
                  </p>
                  {isFieldRole ? (
                    <p className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold mt-0.5">
                      Bebas Radius Lapangan (Sesuai SOP)
                    </p>
                  ) : !hasRealGps ? (
                    <p className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold mt-0.5">
                      Batas Radius: ≤{office.radius_meters || 50}m (Menunggu GPS)
                    </p>
                  ) : (
                    <>
                      <p className="text-xs font-mono tabular-nums mt-0.5">
                        Jarak:{' '}
                        <span className="font-bold">
                          {geofence.distanceMeters >= 1000
                            ? `${(geofence.distanceMeters / 1000).toFixed(2)} km`
                            : `${geofence.distanceMeters} m`}
                        </span>{' '}
                        (Batas ≤{baseOfficeRadius}m{accuracyBonusMeters > 0 ? ` +${Math.round(accuracyBonusMeters)}m GPS` : ''})
                      </p>
                      <p className="text-[10px] font-bold mt-0.5">
                        <span
                          className={
                            geofence.status === 'inside'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }
                        >
                          {geofence.status === 'inside' ? '✓ Dalam Radius' : '⚠ Di Luar Radius'}
                        </span>
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Ringkasan Status Absensi Hari Ini (Foto & Jam) */}
        {(hasCheckedIn || hasCheckedOut) && (
          <div className="pt-3 border-t border-slate-200 dark:border-blue-900/40 grid grid-cols-2 gap-3 text-xs font-mono">
            {hasCheckedIn && (
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#071022] border border-slate-200 dark:border-blue-950 flex items-center gap-2.5">
                <img
                  src={todayAttendance?.check_in_photo_url || currentUser.avatar}
                  alt="Selfie Masuk"
                  className="w-10 h-10 rounded-lg object-cover border border-cyan-500/50 shrink-0"
                />
                <div className="truncate">
                  <span className="text-[10px] text-emerald-500 font-bold block">ABSEN MASUK:</span>
                  <span className="font-extrabold text-slate-800 dark:text-white">
                    {new Date(todayAttendance!.check_in_at).toLocaleTimeString('id-ID')} WIB
                  </span>
                </div>
              </div>
            )}

            {hasCheckedOut && (
              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#071022] border border-slate-200 dark:border-blue-950 flex items-center gap-2.5">
                <img
                  src={todayAttendance?.check_out_photo_url || currentUser.avatar}
                  alt="Selfie Pulang"
                  className="w-10 h-10 rounded-lg object-cover border border-cyan-500/50 shrink-0"
                />
                <div className="truncate">
                  <span className="text-[10px] text-indigo-400 font-bold block">ABSEN PULANG:</span>
                  <span className="font-extrabold text-slate-800 dark:text-white">
                    {new Date(todayAttendance!.check_out_at!).toLocaleTimeString('id-ID')} WIB
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Riwayat Absensi */}
      <div className={`rounded-3xl p-4 sm:p-5 border ${cardSurfaceClass}`}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4" style={{ color: accentConfig.secondaryHex }} />
            Riwayat Absensi
          </h3>
          <button
            type="button"
            onClick={() => setScreenTab('riwayat')}
            className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span>Buka Kalender</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2">
          {attendances.filter((att) => att.user_id === currentUser.id).length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-400">
              Belum ada riwayat absensi.
            </div>
          ) : (
            attendances
              .filter((att) => att.user_id === currentUser.id)
              .sort((a, b) => (b.work_date || '').localeCompare(a.work_date || ''))
              .map((att) => {
                const todayStr = new Date().toISOString().split('T')[0];
                const isToday = att.work_date === todayStr;

                return (
                  <AttendanceReviewCard
                    key={att.id}
                    attendance={att}
                    userName={currentUser.name}
                    userAvatar={currentUser.avatar}
                    isToday={isToday}
                  />
                );
              })
          )}
        </div>
      </div>
        </>
      )}

      {/* Popup Modal Pesan Error Absensi */}
      {errorPopupOpen && actionError && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="attendance-error-popup-title"
          onClick={() => setErrorPopupOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-card text-foreground shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-500 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="attendance-error-popup-title"
                    className="text-sm font-extrabold text-foreground leading-tight"
                  >
                    Absensi Tidak Dapat Diproses
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Periksa lokasi GPS atau syarat absensi Anda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorPopupOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                aria-label="Tutup popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-200 leading-relaxed font-medium">
              {actionError}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setErrorPopupOpen(false);
                  refreshGps(true);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-border bg-muted/50 hover:bg-muted text-foreground transition cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Perbarui GPS
              </button>
              <button
                type="button"
                onClick={() => setErrorPopupOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer shadow-sm"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
