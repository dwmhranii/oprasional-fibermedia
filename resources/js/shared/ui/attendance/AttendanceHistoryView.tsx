import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  MapPin,
  Wifi,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Camera,
  X,
  User,
} from 'lucide-react';

export interface AttendanceHistoryItem {
  id: string | number;
  user_id?: number;
  user_name?: string;
  work_date: string;
  status: string;
  attendance_channel?: 'office' | 'field';
  check_in_at?: string | null;
  check_out_at?: string | null;
  check_in_time?: string | null;
  check_out_time?: string | null;
  late_minutes?: number;
  is_late?: boolean;
  office_name?: string | null;
  office_distance_meters?: number | null;
  wifi_ip?: string | null;
  wifi_ip_verified?: boolean;
  is_suspicious?: boolean;
  suspicious_reason?: string | null;
  review_status?: string | null;
  is_manual?: boolean;
  note?: string | null;
  check_in_photo_url?: string | null;
  check_out_photo_url?: string | null;
}

export interface AttendanceHistoryStats {
  hadir: number;
  tepat: number;
  terlambat: number;
  total: number;
}

export type AttendanceFilterType = 'semua' | 'hadir' | 'terlambat' | 'izin_libur';

interface AttendanceHistoryViewProps {
  currentMonth: string; // YYYY-MM
  onMonthChange: (newMonth: string) => void;
  stats?: AttendanceHistoryStats;
  attendances: AttendanceHistoryItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  headerAction?: React.ReactNode;
  isFieldPwa?: boolean;
  shiftEnabled?: boolean;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const AttendanceHistoryView: React.FC<AttendanceHistoryViewProps> = ({
  currentMonth,
  onMonthChange,
  stats = { hadir: 0, tepat: 0, terlambat: 0, total: 0 },
  attendances,
  isLoading = false,
  isError = false,
  errorMessage = 'Gagal memuat riwayat absensi.',
  onRetry,
  headerAction,
  isFieldPwa = false,
  shiftEnabled = true,
}) => {
  const [activeFilter, setActiveFilter] = useState<AttendanceFilterType>('semua');
  const [photoModalUrl, setPhotoModalUrl] = useState<string | null>(null);

  // Parse YYYY-MM
  const [yearStr, monthStr] = currentMonth.split('-');
  const year = parseInt(yearStr, 10) || new Date().getFullYear();
  const month = parseInt(monthStr, 10) || new Date().getMonth() + 1;

  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  const handlePrevMonth = () => {
    let newYear = year;
    let newMonth = month - 1;
    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    }
    const formatted = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    onMonthChange(formatted);
  };

  const handleNextMonth = () => {
    let newYear = year;
    let newMonth = month + 1;
    if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }
    const formatted = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    onMonthChange(formatted);
  };

  // Filter attendances based on selected pill
  const filteredAttendances = attendances.filter((item) => {
    const isPresent = item.status === 'hadir' || item.status === 'field_checkin';
    const isLate = shiftEnabled && Boolean(item.is_late || (item.late_minutes && item.late_minutes > 0));

    if (activeFilter === 'hadir') {
      return isPresent && !isLate;
    }
    if (activeFilter === 'terlambat') {
      return isPresent && isLate;
    }
    if (activeFilter === 'izin_libur') {
      return ['izin', 'sakit', 'cuti', 'libur', 'alpa'].includes(item.status);
    }
    return true; // 'semua'
  });

  const formatDateDisplay = (dateStr: string) => {
    try {
      const d = new Date(`${dateStr}T00:00:00`);
      const dayName = DAY_NAMES[d.getDay()];
      const dayNum = d.getDate();
      const monthName = MONTH_NAMES[d.getMonth()].slice(0, 3);
      return `${dayName}, ${dayNum} ${monthName} ${d.getFullYear()}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 1. Header Pemilih Bulan (Sesuai Referensi Tampilan) */}
      <div className="p-2 sm:p-2.5 rounded-2xl bg-card border border-border shadow-xs flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="p-2.5 rounded-xl border border-border bg-card/60 hover:bg-accent text-foreground transition-colors cursor-pointer flex items-center justify-center shrink-0"
          title="Bulan Sebelumnya"
          aria-label="Bulan Sebelumnya"
        >
          <ChevronLeft className="w-4 h-4 text-foreground" />
        </button>

        <div className="flex items-center gap-2 font-bold text-sm sm:text-base text-foreground tracking-tight select-none">
          <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          <span>{monthLabel}</span>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          className="p-2.5 rounded-xl border border-border bg-card/60 hover:bg-accent text-foreground transition-colors cursor-pointer flex items-center justify-center shrink-0"
          title="Bulan Berikutnya"
          aria-label="Bulan Berikutnya"
        >
          <ChevronRight className="w-4 h-4 text-foreground" />
        </button>
      </div>

      {/* Header Action opsional (misal: Pemilih Karyawan di Web Admin) */}
      {headerAction && <div>{headerAction}</div>}

      {/* 2. Empat Kartu Rangkuman Statistik: Hadir, Tepat, Terlambat, Total */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {/* Kartu Hadir */}
        <div className="p-3 sm:p-4 rounded-xl border border-border bg-card text-center shadow-2xs space-y-1">
          <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground block truncate">
            Hadir
          </span>
          <span className="text-xl sm:text-2xl font-black text-emerald-500 dark:text-emerald-400 block tabular-nums">
            {isLoading ? '-' : stats.hadir}
          </span>
        </div>

        {/* Kartu Tepat */}
        <div className="p-3 sm:p-4 rounded-xl border border-border bg-card text-center shadow-2xs space-y-1">
          <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground block truncate">
            {shiftEnabled ? 'Tepat' : 'Sudah Absen'}
          </span>
          <span className="text-xl sm:text-2xl font-black text-indigo-500 dark:text-indigo-400 block tabular-nums">
            {isLoading ? '-' : shiftEnabled ? stats.tepat : stats.hadir}
          </span>
        </div>

        {/* Kartu Terlambat */}
        <div className="p-3 sm:p-4 rounded-xl border border-border bg-card text-center shadow-2xs space-y-1">
          <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground block truncate">
            Terlambat
          </span>
          <span className="text-xl sm:text-2xl font-black text-amber-500 dark:text-amber-400 block tabular-nums">
            {isLoading ? '-' : shiftEnabled ? stats.terlambat : 0}
          </span>
        </div>

        {/* Kartu Total */}
        <div className="p-3 sm:p-4 rounded-xl border border-border bg-card text-center shadow-2xs space-y-1">
          <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground block truncate">
            Total
          </span>
          <span className="text-xl sm:text-2xl font-black text-foreground block tabular-nums">
            {isLoading ? '-' : stats.total}
          </span>
        </div>
      </div>

      {/* 3. Tombol Pil Filter: Semua, Hadir, Terlambat, Izin / Libur */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveFilter('semua')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeFilter === 'semua'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-card hover:bg-accent text-slate-700 dark:text-slate-200 border border-border'
          }`}
        >
          Semua
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('hadir')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeFilter === 'hadir'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-card hover:bg-accent text-slate-700 dark:text-slate-200 border border-border'
          }`}
        >
          Hadir
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('terlambat')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeFilter === 'terlambat'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-card hover:bg-accent text-slate-700 dark:text-slate-200 border border-border'
          }`}
        >
          Terlambat
        </button>

        <button
          type="button"
          onClick={() => setActiveFilter('izin_libur')}
          className={`px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeFilter === 'izin_libur'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-card hover:bg-accent text-slate-700 dark:text-slate-200 border border-border'
          }`}
        >
          Izin / Libur
        </button>
      </div>

      {/* 4. Daftar Konten Riwayat Absensi */}
      <div className="space-y-2.5">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-4 rounded-xl border border-border bg-card animate-pulse space-y-2.5"
              >
                <div className="h-4 w-1/3 bg-muted rounded" />
                <div className="h-3 w-1/2 bg-muted/60 rounded" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 rounded-2xl border border-border bg-card text-center space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">{errorMessage}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Muat Ulang
              </button>
            )}
          </div>
        ) : filteredAttendances.length === 0 ? (
          <div className="p-8 rounded-2xl border border-border bg-card text-center space-y-2 shadow-xs">
            <Calendar className="w-8 h-8 text-muted-foreground/50 mx-auto" />
            <p className="text-sm font-semibold text-foreground">
              Belum ada riwayat absensi pada periode ini.
            </p>
            <p className="text-xs text-muted-foreground">
              Catatan kehadiran untuk bulan {monthLabel} akan muncul otomatis saat Anda melakukan absen.
            </p>
          </div>
        ) : !isFieldPwa ? (
          <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Petugas</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Status &amp; Jalur</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Jam Masuk</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Jam Pulang</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">Lokasi &amp; Jarak</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap text-center">Swafoto</th>
                    <th className="py-3 px-4 font-semibold">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAttendances.map((item) => {
                    const isPresent = item.status === 'hadir' || item.status === 'field_checkin';
                    const isLate = shiftEnabled && Boolean(item.is_late || (item.late_minutes && item.late_minutes > 0));
                    const isFieldChannel =
                      item.attendance_channel === 'field' || item.status === 'field_checkin';

                    const checkInText =
                      item.check_in_time ||
                      (item.check_in_at
                        ? new Date(item.check_in_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-');
                    const checkOutText =
                      item.check_out_time ||
                      (item.check_out_at
                        ? new Date(item.check_out_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-');

                    return (
                      <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4 font-semibold text-foreground whitespace-nowrap">
                          {formatDateDisplay(item.work_date)}
                        </td>
                        <td className="py-3 px-4 text-foreground whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <User className="w-3.5 h-3.5 text-primary shrink-0" />
                            {item.user_name || '-'}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isPresent ? (
                              isLate ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                  Terlambat {item.late_minutes ? `${item.late_minutes}m` : ''}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                  {shiftEnabled ? 'Tepat Waktu' : 'Sudah Absen'}
                                </span>
                              )
                            ) : item.status === 'izin' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                                Izin
                              </span>
                            ) : item.status === 'sakit' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                                Sakit
                              </span>
                            ) : item.status === 'cuti' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                                Cuti
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                                Alpa
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground border border-border">
                              {isFieldChannel ? 'Lapangan' : 'Kantor'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-foreground whitespace-nowrap">
                          {checkInText}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-foreground whitespace-nowrap">
                          {checkOutText}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                          {item.office_name ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-primary shrink-0" />
                              <span>{item.office_name}</span>
                              {item.office_distance_meters !== null && item.office_distance_meters !== undefined && (
                                <span className="font-mono text-[10px]">
                                  ({Math.round(item.office_distance_meters)}m)
                                </span>
                              )}
                            </span>
                          ) : isFieldChannel ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <MapPin className="w-3 h-3 shrink-0" />
                              Lapangan
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {item.check_in_photo_url ? (
                              <button
                                type="button"
                                onClick={() => setPhotoModalUrl(item.check_in_photo_url!)}
                                className="w-8 h-8 rounded-md overflow-hidden border border-border hover:border-primary transition-all cursor-pointer"
                                title="Lihat Foto Masuk"
                              >
                                <img
                                  src={item.check_in_photo_url}
                                  alt="Foto Masuk"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                            {item.check_out_photo_url && (
                              <button
                                type="button"
                                onClick={() => setPhotoModalUrl(item.check_out_photo_url!)}
                                className="w-8 h-8 rounded-md overflow-hidden border border-border hover:border-primary transition-all cursor-pointer"
                                title="Lihat Foto Pulang"
                              >
                                <img
                                  src={item.check_out_photo_url}
                                  alt="Foto Pulang"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground max-w-xs truncate" title={item.note || undefined}>
                          {item.note || '-'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          filteredAttendances.map((item) => {
            const isPresent = item.status === 'hadir' || item.status === 'field_checkin';
            const isLate = shiftEnabled && Boolean(item.is_late || (item.late_minutes && item.late_minutes > 0));
            const isFieldChannel =
              item.attendance_channel === 'field' || item.status === 'field_checkin';

            return (
              <div
                key={item.id}
                className="p-3.5 sm:p-4 rounded-xl border border-border bg-card shadow-2xs space-y-3 transition-all hover:border-border/80"
              >
                {/* Baris Atas: Tanggal & Badge Status */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-foreground">
                      {formatDateDisplay(item.work_date)}
                    </h4>
                    {item.user_name && (
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                        <User className="w-3 h-3 text-primary" />
                        {item.user_name}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 justify-end">
                    {isPresent ? (
                      isLate ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          Terlambat {item.late_minutes ? `${item.late_minutes}m` : ''}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          {shiftEnabled ? 'Tepat Waktu' : 'Sudah Absen'}
                        </span>
                      )
                    ) : item.status === 'izin' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                        Izin
                      </span>
                    ) : item.status === 'sakit' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                        Sakit
                      </span>
                    ) : item.status === 'cuti' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                        Cuti
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                        Alpa
                      </span>
                    )}

                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground border border-border">
                      {isFieldChannel ? 'Jalur Lapangan' : 'Jalur Kantor'}
                    </span>
                  </div>
                </div>

                {/* Baris Tengah: Rincian Jam Masuk & Jam Pulang */}
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-muted/40 text-xs">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block">
                      Absen Masuk
                    </span>
                    <span className="font-extrabold text-foreground font-mono">
                      {item.check_in_time || (item.check_in_at ? new Date(item.check_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-')}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block">
                      Absen Pulang
                    </span>
                    <span className="font-extrabold text-foreground font-mono">
                      {item.check_out_time || (item.check_out_at ? new Date(item.check_out_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-')}
                    </span>
                  </div>
                </div>

                {/* Baris Bawah: Metadata Lokasi, WiFi, dan Thumbnail Foto */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-2 truncate">
                    {item.office_name ? (
                      <span className="flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-primary shrink-0" />
                        <span className="truncate">{item.office_name}</span>
                        {item.office_distance_meters !== null && item.office_distance_meters !== undefined && (
                          <span className="text-[10px] text-muted-foreground font-mono">
                            ({Math.round(item.office_distance_meters)}m)
                          </span>
                        )}
                      </span>
                    ) : isFieldChannel ? (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span>Absensi Lapangan Terverifikasi</span>
                      </span>
                    ) : null}

                    {item.wifi_ip_verified && (
                      <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <Wifi className="w-3 h-3 shrink-0" />
                        <span className="hidden sm:inline">Wi-Fi Valid</span>
                      </span>
                    )}
                  </div>

                  {/* Thumbnail Swafoto Preview */}
                  {(item.check_in_photo_url || item.check_out_photo_url) && (
                    <div className="flex items-center gap-1 shrink-0">
                      {item.check_in_photo_url && (
                        <button
                          type="button"
                          onClick={() => setPhotoModalUrl(item.check_in_photo_url!)}
                          className="w-7 h-7 rounded-md overflow-hidden border border-border hover:border-primary transition-all relative cursor-pointer"
                          title="Lihat Foto Masuk"
                        >
                          <img
                            src={item.check_in_photo_url}
                            alt="Foto Masuk"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                      {item.check_out_photo_url && (
                        <button
                          type="button"
                          onClick={() => setPhotoModalUrl(item.check_out_photo_url!)}
                          className="w-7 h-7 rounded-md overflow-hidden border border-border hover:border-primary transition-all relative cursor-pointer"
                          title="Lihat Foto Pulang"
                        >
                          <img
                            src={item.check_out_photo_url}
                            alt="Foto Pulang"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {item.note && (
                  <div className="p-2 rounded bg-muted/30 border border-border/50 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">Catatan:</span> {item.note}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal Lightbox Foto Swafoto */}
      {photoModalUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          onClick={() => setPhotoModalUrl(null)}
        >
          <div
            className="relative max-w-sm sm:max-w-md w-full bg-card rounded-2xl border border-border overflow-hidden p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-2 pb-3">
              <span className="text-xs font-bold text-foreground">Swafoto Kehadiran</span>
              <button
                type="button"
                onClick={() => setPhotoModalUrl(null)}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={photoModalUrl}
              alt="Swafoto Kehadiran"
              className="w-full h-auto rounded-xl max-h-[70vh] object-contain bg-black/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
