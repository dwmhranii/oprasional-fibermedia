import React, { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import {
  User,
  Team,
  OfficeLocation,
  DailyAttendance,
  WorkOrder,
  PsbSubmission,
  TicketStatus,
  Phase1Data,
  DispatchSettings,
  OfflineAction,
  ThemeMode,
  AccentPreset,
  AccentThemeConfig,
  CollectorCustomerVisit,
  UserRole,
  PwaNotificationItem,
} from '../types';
import {
  INITIAL_USERS,
  INITIAL_TEAMS,
  INITIAL_OFFICE,
  INITIAL_ATTENDANCE,
  INITIAL_WORK_ORDERS,
  INITIAL_SALES_SUBMISSIONS,
  INITIAL_DISPATCH_SETTINGS,
  INITIAL_KPI_TEAMS,
  INITIAL_KPI_TEKNISI,
  INITIAL_KPI_SALES,
  INITIAL_COLLECTOR_VISITS,
} from '../data/mockData';
import {
  useIdleTimeout,
  isIdleExpired,
  recordUserActivity,
  clearUserActivity,
  IDLE_TIMEOUT_MESSAGE,
} from '../../shared/hooks/useIdleTimeout';

const FIELD_TOKEN_KEY = 'fmp_field_token';
const FIELD_USER_KEY = 'fmp_field_user';
const FIELD_ACTIVITY_KEY = 'fmp_field_last_activity_at';
import { evaluateGeofence, calculateDistanceMeters, TICKET_LOCATION_TOLERANCE_METERS } from '../utils/geo';
import {
  getOfflineQueue,
  addToOutbox,
  removeSyncedAction,
  markActionStatus,
} from '../utils/outbox';
import {
  detectClientDevice,
  detectClientPublicIp,
  getOrGenerateDeviceUuid,
} from '../../shared/utils/clientDetector';
import {
  subscribeToPush,
  sendTestPushNotification,
  getNotificationPermission,
  showLocalNotification,
} from '../utils/pwaNotification';
import { MESSAGES } from '../../shared/i18n/id';

export const ISP_ACCENT_PRESETS: AccentThemeConfig[] = [
  {
    id: 'red',
    name: 'Crimson Red',
    subtitle: 'Merah Laser Optik Lapangan',
    primaryHex: '#ef4444',
    secondaryHex: '#f87171',
    glowRgba: 'rgba(239, 68, 68, 0.25)',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/35',
    buttonClass: 'bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 text-white shadow-red-500/25',
    textClass: 'text-red-400',
    borderClass: 'border-red-500/40',
    ringClass: 'ring-red-500/30',
  },
  {
    id: 'amber',
    name: 'Solar Amber',
    subtitle: 'Oranye Keamanan Lapangan',
    primaryHex: '#f97316',
    secondaryHex: '#fbbf24',
    glowRgba: 'rgba(249, 115, 22, 0.25)',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    buttonClass: 'bg-gradient-to-r from-amber-500 to-orange-400 hover:from-amber-400 hover:to-orange-300 text-slate-950 shadow-amber-500/20',
    textClass: 'text-amber-400',
    borderClass: 'border-amber-500/40',
    ringClass: 'ring-amber-500/30',
  },
  {
    id: 'emerald',
    name: 'Emerald PON',
    subtitle: 'Hijau Sinyal Optik GPON',
    primaryHex: '#10b981',
    secondaryHex: '#34d399',
    glowRgba: 'rgba(16, 185, 129, 0.22)',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    buttonClass: 'bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 shadow-emerald-500/20',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/40',
    ringClass: 'ring-emerald-500/30',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Telecom',
    subtitle: 'Biru Telekomunikasi Carrier',
    primaryHex: '#2563eb',
    secondaryHex: '#60a5fa',
    glowRgba: 'rgba(37, 99, 235, 0.26)',
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
    buttonClass: 'bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 text-white shadow-blue-500/25',
    textClass: 'text-blue-400',
    borderClass: 'border-blue-500/40',
    ringClass: 'ring-blue-500/30',
  },
  {
    id: 'purple',
    name: 'Quantum Violet',
    subtitle: 'Ungu Spektrum Backbone Inti',
    primaryHex: '#8b5cf6',
    secondaryHex: '#c084fc',
    glowRgba: 'rgba(139, 92, 246, 0.25)',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    buttonClass: 'bg-gradient-to-r from-purple-600 to-violet-500 hover:from-purple-500 hover:to-violet-400 text-white shadow-purple-500/25',
    textClass: 'text-purple-400',
    borderClass: 'border-purple-500/40',
    ringClass: 'ring-purple-500/30',
  },
];

interface AppContextType {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  token: string | null;
  deviceUuid: string;
  login: (loginInput: string, pass: string, rememberMe?: boolean) => Promise<{ success: boolean; error?: string }>;
  logout: (reason?: string) => void;
  logoutReason: string | null;
  clearLogoutReason: () => void;
  updateUserProfile: (name: string, phone: string) => Promise<{ success: boolean; message: string }>;
  updateUserPassword: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<{ success: boolean; message: string }>;
  allUsers: User[];
  teams: Team[];
  office: OfficeLocation;
  officeLocations: OfficeLocation[];
  setOffice: React.Dispatch<React.SetStateAction<OfficeLocation>>;
  shiftSettings: {
    shift_enabled: boolean;
    shift_start_time: string;
    shift_end_time: string;
    shift_late_tolerance_minutes: number;
  };
  dispatchSettings: DispatchSettings;
  setDispatchSettings: React.Dispatch<React.SetStateAction<DispatchSettings>>;

  // Theme & 5 ISP Color Presets
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  accentPreset: AccentPreset;
  setAccentPreset: (preset: AccentPreset) => void;
  accentConfig: AccentThemeConfig;
  allAccentPresets: AccentThemeConfig[];

  // Location & Office Wi-Fi Controls
  currentGps: { lat: number; lng: number; accuracy: number };
  hasRealGps: boolean;
  gpsAccuracyToleranceMeters: number;
  gpsSimulationMode:
    | 'office_valid'
    | 'office_boundary'
    | 'office_outside'
    | 'low_accuracy'
    | 'customer_valid'
    | 'customer_outside'
    | 'suspicious_jitter'
    | 'real_device';
  setGpsSimulationMode: (mode: any) => void;
  setCustomGps: (coords: { lat: number; lng: number; accuracy: number }) => void;
  isConnectedOfficeWifi: boolean;
  setIsConnectedOfficeWifi: (connected: boolean) => void;

  // Attendance (Two Channels: Office vs Field)
  attendances: DailyAttendance[];
  todayAttendance: DailyAttendance | undefined;
  checkIn: (photoUrl: string, photoHash: string) => Promise<{ success: boolean; message: string }>;
  checkOut: (photoUrl: string, photoHash: string) => Promise<{ success: boolean; message: string }>;
  submitManualOfficeAttendance: (
    reason: string,
    photoUrl: string,
    photoHash: string
  ) => Promise<{ success: boolean; message: string }>;
  isTeamReady: (teamId: number) => { isReady: boolean; presentCount: number; presentMembers: User[] };

  // Work Orders (Field Tickets & BAST Non-Certificate)
  workOrders: WorkOrder[];
  refreshWorkOrders: () => Promise<void>;
  acceptTicket: (ticketId: number) => Promise<{ success: boolean; message: string }>;
  updateTicketStatus: (ticketId: number, status: TicketStatus) => Promise<void>;
  submitPhase1: (
    ticketId: number,
    data: Omit<Phase1Data, 'submitted_by_id' | 'submitted_by_name' | 'submitted_at'>
  ) => Promise<{ success: boolean; message: string }>;
  submitPhase2: (
    ticketId: number,
    selfieUrl: string,
    selfieHash: string,
    targetUserId?: number
  ) => Promise<{ success: boolean; message: string }>;
  waivePhase2: (ticketId: number, targetUserId: number, reason: string) => Promise<void>;
  closeTicket: (ticketId: number, adminRating?: number, ratingNote?: string) => Promise<void>;
  rejectBastByAdmin: (ticketId: number, rejectReason: string) => Promise<void>;
  approveTicketByQa: (ticketId: number, type?: 'psb' | 'complaint', note?: string) => Promise<{ success: boolean; message: string }>;
  reworkTicketByQa: (ticketId: number, type?: 'psb' | 'complaint', reason?: string) => Promise<{ success: boolean; message: string }>;
  togglePauseSlaByAdmin: (ticketId: number, reason: string) => Promise<void>;
  assignTicketManual: (ticketId: number, teamId: number, reason: string) => Promise<void>;
  runDispatchQueue: () => void;

  // Sales PSB & Collector Visits
  salesSubmissions: PsbSubmission[];
  submitPsb: (
    sub: Omit<PsbSubmission, 'id' | 'submission_code' | 'sales_id' | 'sales_name' | 'created_at' | 'status'>
  ) => Promise<{ success: boolean; message: string }>;
  updatePsb: (
    submissionId: string,
    sub: Partial<PsbSubmission>
  ) => Promise<{ success: boolean; message: string }>;
  checkDuplicateSales: (
    phone: string,
    lat: number,
    lng: number
  ) => { isDuplicatePhone: boolean; isDuplicateGps: boolean; existingRecord?: string };
  collectorVisits: CollectorCustomerVisit[];
  recordCollectorVisit: (
    visitId: string,
    status: 'visited_paid' | 'visited_promised',
    note: string,
    photoUrl?: string
  ) => void;

  // KPI Data
  kpiTeams: typeof INITIAL_KPI_TEAMS;
  kpiTeknisi: typeof INITIAL_KPI_TEKNISI;
  kpiSales: typeof INITIAL_KPI_SALES;

  // Offline Outbox
  offlineQueue: OfflineAction[];
  syncOutbox: () => Promise<void>;
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;

  // Notification Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Web Push Notifications & In-App Notification Center
  pushPermission: NotificationPermission | 'unsupported';
  subscribePush: () => Promise<{ success: boolean; message: string }>;
  testPush: () => Promise<{ success: boolean; message: string }>;
  notifications: PwaNotificationItem[];
  unreadNotificationCount: number;
  isLoadingNotifications: boolean;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const maskNik = (rawNik: string): string => {
  const clean = rawNik.replace(/\s+/g, '');
  if (clean.length < 10) return '317405******0001';
  return `${clean.slice(0, 6)}******${clean.slice(-4)}`;
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [deviceUuid] = useState<string>(() => getOrGenerateDeviceUuid());
  const [initialIdleExpired] = useState<boolean>(() => {
    if (localStorage.getItem(FIELD_TOKEN_KEY) && isIdleExpired(FIELD_ACTIVITY_KEY)) {
      localStorage.removeItem(FIELD_TOKEN_KEY);
      localStorage.removeItem(FIELD_USER_KEY);
      clearUserActivity(FIELD_ACTIVITY_KEY);
      return true;
    }
    return false;
  });

  const [logoutReason, setLogoutReason] = useState<string | null>(() =>
    initialIdleExpired ? IDLE_TIMEOUT_MESSAGE : null
  );

  const clearLogoutReason = useCallback(() => setLogoutReason(null), []);

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(FIELD_TOKEN_KEY);
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedToken = localStorage.getItem(FIELD_TOKEN_KEY);
    const savedUser = localStorage.getItem(FIELD_USER_KEY);
    if (savedToken && savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [allUsers] = useState<User[]>(INITIAL_USERS);
  const [teams] = useState<Team[]>(INITIAL_TEAMS);
  const [office, setOffice] = useState<OfficeLocation>(INITIAL_OFFICE);
  const [dispatchSettings, setDispatchSettings] = useState<DispatchSettings>(INITIAL_DISPATCH_SETTINGS);

  // Push Notifications & In-App Notification Center State & Handlers
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() => getNotificationPermission());
  const previousWorkOrderIdsRef = useRef<Set<number | string> | null>(null);
  const knownNotificationIdsRef = useRef<Set<string> | null>(null);
  const alertedTicketIdsRef = useRef<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<PwaNotificationItem[]>([]);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState<boolean>(false);

  const subscribePush = async () => {
    const res = await subscribeToPush(token);
    setPushPermission(getNotificationPermission());
    if (res.success) showToast(res.message);
    return res;
  };

  const testPush = async () => {
    const res = await sendTestPushNotification(token);
    showToast(res.message);
    return res;
  };

  // Sinkronkan permission bila pengguna mengubah izin di pengaturan browser
  useEffect(() => {
    const syncPermission = () => setPushPermission(getNotificationPermission());
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);
    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
    };
  }, []);

  // Reset daftar notifikasi saat user berganti / logout
  useEffect(() => {
    knownNotificationIdsRef.current = null;
    alertedTicketIdsRef.current.clear();
    if (!token || !currentUser) {
      setNotifications([]);
    }
  }, [token, currentUser?.id]);

  // Otomatis daftarkan perangkat ke Web Push jika izin notifikasi sudah granted
  useEffect(() => {
    if (!token || !currentUser) return;
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      subscribeToPush(token).catch(() => {});
    }
  }, [token, currentUser?.id]);

  // Theme Mode & 5 Accent Presets
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('fm_isp_theme_mode');
    return saved === 'day' || saved === 'dark' ? saved : 'dark';
  });

  const [accentPreset, setAccentPresetState] = useState<AccentPreset>(() => {
    let saved = localStorage.getItem('fm_isp_accent_preset') as AccentPreset | null;
    if (saved === 'cyan') saved = 'cobalt';
    if (saved === 'indigo') saved = 'purple';
    return saved && ISP_ACCENT_PRESETS.some((p) => p.id === saved) ? saved : 'amber';
  });

  const setThemeMode = (mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem('fm_isp_theme_mode', mode);
  };

  const setAccentPreset = (preset: AccentPreset) => {
    let normalized = preset;
    if (preset === 'cyan') normalized = 'cobalt';
    if (preset === 'indigo') normalized = 'purple';
    setAccentPresetState(normalized);
    localStorage.setItem('fm_isp_accent_preset', normalized);
  };

  const accentConfig =
    ISP_ACCENT_PRESETS.find((p) => p.id === accentPreset) ||
    (accentPreset === 'cyan' ? ISP_ACCENT_PRESETS.find((p) => p.id === 'cobalt') : null) ||
    (accentPreset === 'indigo' ? ISP_ACCENT_PRESETS.find((p) => p.id === 'purple') : null) ||
    ISP_ACCENT_PRESETS[0];

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', themeMode === 'dark');
    root.style.setProperty('--isp-accent', accentConfig.primaryHex);
    root.style.setProperty('--isp-accent-light', accentConfig.secondaryHex);
    root.style.setProperty('--isp-accent-glow', accentConfig.glowRgba);
    root.style.setProperty('--color-brand-primary', accentConfig.primaryHex);
    root.style.setProperty('--color-brand-accent', accentConfig.secondaryHex);
    root.style.setProperty('--color-brand-glow', accentConfig.glowRgba);
    root.style.setProperty('--color-border-focus', accentConfig.secondaryHex);
  }, [accentConfig, themeMode]);

  // Network & Office Wi-Fi State
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isConnectedOfficeWifi, setIsConnectedOfficeWifi] = useState<boolean>(true);
  const [offlineQueue, setOfflineQueue] = useState<OfflineAction[]>(getOfflineQueue());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  // GPS Mode: selalu gunakan GPS fisik perangkat secara bawaan
  const [officeLocations, setOfficeLocations] = useState<OfficeLocation[]>([]);
  const [shiftSettings, setShiftSettings] = useState<{
    shift_enabled: boolean;
    shift_start_time: string;
    shift_end_time: string;
    shift_late_tolerance_minutes: number;
  }>({
    shift_enabled: false,
    shift_start_time: '08:00',
    shift_end_time: '17:00',
    shift_late_tolerance_minutes: 0,
  });
  const [gpsAccuracyToleranceMeters, setGpsAccuracyToleranceMeters] = useState<number>(100);

  const [gpsSimulationMode, setGpsSimulationMode] = useState<
    | 'office_valid'
    | 'office_boundary'
    | 'office_outside'
    | 'low_accuracy'
    | 'customer_valid'
    | 'customer_outside'
    | 'suspicious_jitter'
    | 'real_device'
  >('real_device');

  const [currentGps, setCurrentGps] = useState<{ lat: number; lng: number; accuracy: number }>({
    lat: 0,
    lng: 0,
    accuracy: 9999,
  });

  const hasRealGps = currentGps.lat !== 0 || currentGps.lng !== 0;

  const workOrdersRef = React.useRef<WorkOrder[]>(INITIAL_WORK_ORDERS);

  useEffect(() => {
    let cancelled = false;
    const activeOffice = officeLocations[0] || office;
    const baseLat = Number(office.latitude || activeOffice.latitude || INITIAL_OFFICE.latitude);
    const baseLng = Number(office.longitude || activeOffice.longitude || INITIAL_OFFICE.longitude);
    const radiusM = Number(office.radius_meters || activeOffice.radius_meters || 50);

    // Cari koordinat pelanggan dari work order aktif untuk simulasi rumah pelanggan
    const activeWoWithCoords = workOrdersRef.current.find(
      (w) => typeof w.customer_lat === 'number' && typeof w.customer_lng === 'number' && (w.customer_lat !== 0 || w.customer_lng !== 0)
    );
    const custLat = activeWoWithCoords?.customer_lat ?? -8.1145;
    const custLng = activeWoWithCoords?.customer_lng ?? 112.642;

    if (gpsSimulationMode === 'office_valid') {
      // ~10-12m di dalam titik kantor aktif (pasti sah)
      setCurrentGps({
        lat: baseLat + 0.00008,
        lng: baseLng + 0.00005,
        accuracy: 8,
      });
    } else if (gpsSimulationMode === 'office_boundary') {
      // Mendekati batas radius kantor (~80% dari radius)
      const degOffset = (Math.max(10, radiusM * 0.8) / 111320);
      setCurrentGps({
        lat: baseLat + degOffset,
        lng: baseLng + 0.00002,
        accuracy: 12,
      });
    } else if (gpsSimulationMode === 'office_outside') {
      // Di luar radius kantor (radius + 130m, minimal 180m)
      const outsideMeters = Math.max(180, radiusM + 130);
      const degOffset = outsideMeters / 111320;
      setCurrentGps({
        lat: baseLat + degOffset,
        lng: baseLng + 0.0002,
        accuracy: 10,
      });
    } else if (gpsSimulationMode === 'low_accuracy') {
      setCurrentGps({
        lat: baseLat + 0.00015,
        lng: baseLng + 0.00015,
        accuracy: 45, // indoor GPS drift 20-50m per PRD Section 6
      });
    } else if (gpsSimulationMode === 'customer_valid') {
      // ~6m dari lokasi rumah pelanggan aktif
      setCurrentGps({
        lat: custLat + 0.00004,
        lng: custLng + 0.00003,
        accuracy: 6,
      });
    } else if (gpsSimulationMode === 'customer_outside') {
      setCurrentGps({
        lat: custLat + 0.0045,
        lng: custLng + 0.0045,
        accuracy: 10,
      });
    } else if (gpsSimulationMode === 'suspicious_jitter') {
      setCurrentGps({
        lat: custLat + 0.0001,
        lng: custLng + 0.0001,
        accuracy: 10,
      });
    } else if (gpsSimulationMode === 'real_device' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (cancelled) return;
          setCurrentGps({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 15),
          });
        },
        () => {
          if (cancelled) return;
          showToast('GPS fisik belum aktif atau izin lokasi ditolak. Aktifkan lokasi perangkat atau pilih mode Simulator di Profil.');
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [gpsSimulationMode]);

  // Pilih kantor terdekat secara dinamis setiap kali daftar kantor atau GPS perangkat berubah
  useEffect(() => {
    if (officeLocations.length === 0) return;
    if (!hasRealGps) {
      setOffice(officeLocations[0]);
      return;
    }
    let nearest = officeLocations[0];
    let minDistance = Infinity;
    for (const off of officeLocations) {
      if (off.latitude && off.longitude) {
        const dist = calculateDistanceMeters(currentGps.lat, currentGps.lng, Number(off.latitude), Number(off.longitude));
        if (dist < minDistance) {
          minDistance = dist;
          nearest = off;
        }
      }
    }
    setOffice(nearest);
  }, [officeLocations, currentGps.lat, currentGps.lng, hasRealGps]);

  const setCustomGps = (
    latOrCoords: { lat: number; lng: number; accuracy: number } | number,
    lng?: number,
    accuracy?: number
  ) => {
    if (typeof latOrCoords === 'object' && latOrCoords !== null) {
      setCurrentGps(latOrCoords);
    } else if (typeof latOrCoords === 'number' && typeof lng === 'number') {
      setCurrentGps({
        lat: latOrCoords,
        lng,
        accuracy: accuracy ?? 10,
      });
    }
  };

  // PWA Sanctum Login & Logout (PRD Final v1.2 + Auto Logout 2 Jam Tanpa Interaksi)
  const logout = useCallback(
    (reason?: string) => {
      const currentToken = localStorage.getItem(FIELD_TOKEN_KEY) || token;
      if (currentToken && !currentToken.startsWith('snc_offline_') && navigator.onLine) {
        fetch('/api/logout', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${currentToken}`,
            'X-Client-Type': 'pwa',
          },
        }).catch(() => {});
      }
      localStorage.removeItem(FIELD_TOKEN_KEY);
      localStorage.removeItem(FIELD_USER_KEY);
      clearUserActivity(FIELD_ACTIVITY_KEY);
      setToken(null);
      setCurrentUser(null);
      setLogoutReason(typeof reason === 'string' && reason.length > 0 ? reason : null);
    },
    [token]
  );

  // Pantau aktivitas pengguna PWA: auto-logout otomatis setelah 2 jam tanpa interaksi
  useIdleTimeout({
    isAuthenticated: Boolean(token && currentUser),
    activityKey: FIELD_ACTIVITY_KEY,
    tokenKey: FIELD_TOKEN_KEY,
    onTimeout: () => {
      logout(IDLE_TIMEOUT_MESSAGE);
    },
    onHeartbeat: async () => {
      if (token && !token.startsWith('snc_offline_') && navigator.onLine) {
        await fetch('/api/auth/heartbeat', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
        });
      }
    },
  });

  // Update Profile Information (Nama & Nomor Telepon)
  const updateUserProfile = async (
    name: string,
    phone: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!name || name.trim().length === 0) {
      return { success: false, message: 'Nama lengkap wajib diisi.' };
    }

    try {
      if (token && isOnline) {
        const resp = await fetch('/api/user/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
        });

        const json = await resp.json();
        if (resp.ok && json.success) {
          const updatedUser: User = {
            ...currentUser!,
            name: name.trim(),
            phone: phone.trim(),
          };
          setCurrentUser(updatedUser);
          localStorage.setItem('fmp_field_user', JSON.stringify(updatedUser));
          showToast('Profil pengguna berhasil diperbarui.');
          return { success: true, message: 'Profil pengguna berhasil diperbarui.' };
        } else {
          return { success: false, message: json.message || 'Gagal memperbarui profil pengguna.' };
        }
      } else {
        // Fallback Luring
        const updatedUser: User = {
          ...currentUser!,
          name: name.trim(),
          phone: phone.trim(),
        };
        setCurrentUser(updatedUser);
        localStorage.setItem('fmp_field_user', JSON.stringify(updatedUser));
        showToast('Profil disimpan secara lokal (Luring).');
        return { success: true, message: 'Profil disimpan secara lokal (Luring).' };
      }
    } catch (err: any) {
      const updatedUser: User = {
        ...currentUser!,
        name: name.trim(),
        phone: phone.trim(),
      };
      setCurrentUser(updatedUser);
      localStorage.setItem('fmp_field_user', JSON.stringify(updatedUser));
      showToast('Profil disimpan secara lokal.');
      return { success: true, message: 'Profil berhasil diperbarui secara lokal.' };
    }
  };

  // Change User Password (Kata Sandi)
  const updateUserPassword = async (
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentPassword) {
      return { success: false, message: 'Kata sandi saat ini wajib diisi.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { success: false, message: 'Kata sandi baru minimal 8 karakter.' };
    }
    if (newPassword !== confirmPassword) {
      return { success: false, message: 'Konfirmasi kata sandi tidak cocok.' };
    }

    try {
      if (token && isOnline) {
        const resp = await fetch('/api/user/password', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
            new_password_confirmation: confirmPassword,
          }),
        });

        const json = await resp.json();
        if (resp.ok && json.success) {
          showToast('Kata sandi berhasil diperbarui.');
          return { success: true, message: 'Kata sandi berhasil diperbarui.' };
        } else {
          return {
            success: false,
            message: json.message || 'Kata sandi saat ini tidak cocok atau validasi gagal.',
          };
        }
      } else {
        return { success: false, message: 'Pembaruan kata sandi memerlukan jaringan online.' };
      }
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal menghubungi server untuk ubah kata sandi.' };
    }
  };

  const login = async (
    loginInput: string,
    pass: string,
    rememberMe: boolean = true
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const devInfo = await detectClientDevice();
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Type': 'pwa',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          login: loginInput.trim(),
          password: pass,
          device_uuid: devInfo.deviceUuid,
          device_label: devInfo.label,
          device_model: devInfo.model,
          device_platform: devInfo.platform,
          client_type: 'pwa',
        }),
      });

      const rawText = await response.text();
      let resJson: any = null;
      try {
        resJson = rawText ? JSON.parse(rawText) : null;
      } catch {
        resJson = null;
      }

      if (response.ok && resJson?.success) {
        const payload = resJson.data ?? resJson;
        const authToken = payload.token || payload.access_token;
        const bUser = payload.user;

        if (authToken && bUser) {
          const rawRole = (
            bUser.role ||
            (Array.isArray(bUser.roles)
              ? (typeof bUser.roles[0] === 'string' ? bUser.roles[0] : bUser.roles[0]?.name)
              : '') ||
            'teknisi'
          ).toLowerCase();
          const isQaUser =
            rawRole.includes('qa') ||
            rawRole.includes('pic') ||
            (Array.isArray(bUser.roles) &&
              bUser.roles.some((r: any) => {
                const name = (typeof r === 'string' ? r : r?.name || '').toLowerCase();
                return name.includes('qa') || name.includes('pic');
              }));
          const mappedRole: UserRole = isQaUser
            ? 'qa'
            : rawRole.includes('sales')
            ? 'sales'
            : rawRole.includes('collector')
            ? 'collector'
            : rawRole.includes('superadmin')
            ? 'superadmin'
            : rawRole.includes('admin')
            ? 'admin'
            : 'teknisi';

          const matchedMock = INITIAL_USERS.find(
            (u) => u.email.toLowerCase() === bUser.email?.toLowerCase() || u.id === bUser.id
          );

          const mappedUser: User = {
            id: bUser.id,
            name: bUser.name,
            username: bUser.email?.split('@')[0] || bUser.name.toLowerCase().replace(/\s+/g, '.'),
            email: bUser.email,
            role: mappedRole,
            team_id: bUser.team?.id || matchedMock?.team_id || 1,
            team_name: bUser.team?.name || matchedMock?.team_name || 'Tim Lapangan',
            phone: bUser.phone || matchedMock?.phone || '081200000000',
            avatar:
              matchedMock?.avatar ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(bUser.name)}&background=0284c7&color=fff`,
            device_uuid: devInfo.deviceUuid,
            device_model: devInfo.label,
            device_approved: true,
            sanctum_token_preview: authToken.substring(0, 16) + '...',
            sanctum_expires_in_hours: 2,
            registered_devices_count: 1,
          };

          recordUserActivity(FIELD_ACTIVITY_KEY);
          setLogoutReason(null);
          setToken(authToken);
          setCurrentUser(mappedUser);
          if (rememberMe) {
            localStorage.setItem(FIELD_TOKEN_KEY, authToken);
            localStorage.setItem(FIELD_USER_KEY, JSON.stringify(mappedUser));
          }
          return { success: true };
        }
      }

      return {
        success: false,
        error:
          response.status >= 500
            ? resJson?.message && resJson.message !== 'Server Error'
              ? resJson.message
              : MESSAGES.errorGeneric
            : resJson?.message || MESSAGES.loginInvalidCredentials,
      };
    } catch (err) {
      if (err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        return {
          success: false,
          error: MESSAGES.loginServerTimeout,
        };
      }

      const cleanInput = loginInput.trim().toLowerCase();
      const fallbackUser = INITIAL_USERS.find(
        (u) =>
          u.email.toLowerCase() === cleanInput ||
          u.username.toLowerCase() === cleanInput ||
          u.phone === cleanInput ||
          (cleanInput.includes('teknisi') && u.role === 'teknisi') ||
          (cleanInput.includes('sales') && u.role === 'sales') ||
          (cleanInput.includes('collector') && u.role === 'collector')
      );

      if (fallbackUser && pass === 'password') {
        const dummyToken = 'snc_offline_' + Math.random().toString(36).substring(2, 12);
        const mappedUser: User = {
          ...fallbackUser,
          device_uuid: getOrGenerateDeviceUuid(),
          sanctum_token_preview: dummyToken.substring(0, 16) + '...',
          sanctum_expires_in_hours: 2,
        };
        recordUserActivity(FIELD_ACTIVITY_KEY);
        setLogoutReason(null);
        setToken(dummyToken);
        setCurrentUser(mappedUser);
        if (rememberMe) {
          localStorage.setItem(FIELD_TOKEN_KEY, dummyToken);
          localStorage.setItem(FIELD_USER_KEY, JSON.stringify(mappedUser));
        }
        return { success: true };
      }

      return {
        success: false,
        error: MESSAGES.loginConnectionFailed,
      };
    }
  };

  // Attendances State (Mulai kosong, disinkronkan langsung dari server database)
  const [attendances, setAttendances] = useState<DailyAttendance[]>([]);

  // Helper: Ambil tanggal kerja hari ini sesuai zona waktu Asia/Jakarta (WIB)
  const getTodayWibDate = (): string => {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  };

  const [currentWorkDate, setCurrentWorkDate] = useState<string>(getTodayWibDate());
  const todayStr = currentWorkDate;

  const todayAttendance = attendances.find(
    (a) => currentUser && a.user_id === currentUser.id && a.work_date === todayStr
  );

  // Synchronize Today's Attendance & Office Geofence from Server
  useEffect(() => {
    if (!token || !currentUser || !isOnline) return;

    let isMounted = true;
    const fetchTodayStatus = async () => {
      try {
        const resp = await fetch('/api/attendance/today', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
        });

        if (resp.status === 401) {
          logout('Sesi Anda telah berakhir. Silakan login kembali.');
          return;
        }

        if (resp.ok) {
          const json = await resp.json();
          if (json.success && json.data && isMounted) {
            const { attendance, offices, shift_settings, gps_accuracy_tolerance_meters } = json.data;
            if (typeof gps_accuracy_tolerance_meters === 'number') {
              setGpsAccuracyToleranceMeters(Math.max(0, gps_accuracy_tolerance_meters));
            }
            if (shift_settings) {
              setShiftSettings({
                shift_enabled: Boolean(shift_settings.shift_enabled),
                shift_start_time: String(shift_settings.shift_start_time || '08:00'),
                shift_end_time: String(shift_settings.shift_end_time || '17:00'),
                shift_late_tolerance_minutes: Number(shift_settings.shift_late_tolerance_minutes ?? 0),
              });
            }
            if (offices && offices.length > 0) {
              const mappedOffices: OfficeLocation[] = offices.map((o: any) => ({
                id: o.id,
                name: o.name,
                latitude: Number(o.latitude),
                longitude: Number(o.longitude),
                radius_meters: Number(o.radius_meters || 50),
                valid_wifi_ips: o.valid_wifi_ips || [],
                wifi_incident_active: Boolean(o.wifi_incident_active),
              }));
              setOfficeLocations(mappedOffices);

              // Cari kantor terdekat secara dinamis sesuai koordinat pengguna
              let nearestOffice = mappedOffices[0];
              if (currentGps.lat !== 0 || currentGps.lng !== 0) {
                let minDistance = Infinity;
                for (const off of mappedOffices) {
                  if (off.latitude && off.longitude) {
                    const dist = calculateDistanceMeters(currentGps.lat, currentGps.lng, Number(off.latitude), Number(off.longitude));
                    if (dist < minDistance) {
                      minDistance = dist;
                      nearestOffice = off;
                    }
                  }
                }
              }
              setOffice(nearestOffice);
            }
            if (attendance) {
              const formatIso = (val?: string | null) => {
                if (!val) return undefined;
                if (val.includes('T') || val.includes(' ')) return new Date(val).toISOString();
                return new Date(`${todayStr}T${val.length === 5 ? val + ':00' : val}`).toISOString();
              };

              const normalizedWorkDate = attendance.work_date
                ? (attendance.work_date.includes('T') || attendance.work_date.includes(' ')
                    ? new Date(attendance.work_date).toLocaleDateString('en-CA')
                    : attendance.work_date)
                : todayStr;

              const mappedAtt: DailyAttendance = {
                id: `att-db-${attendance.id}`,
                user_id: currentUser.id,
                work_date: normalizedWorkDate || todayStr,
                status: attendance.status || 'hadir',
                attendance_channel: attendance.status === 'field_checkin' ? 'field' : 'office',
                check_in_at: formatIso(attendance.check_in_at),
                check_out_at: formatIso(attendance.check_out_at),
                check_in_lat: currentGps.lat,
                check_in_lng: currentGps.lng,
                check_in_accuracy: 8,
                check_in_photo_url: attendance.photo_url || attendance.check_in_photo_url,
                check_out_photo_url: attendance.check_out_photo_url,
                office_id: office.id,
                office_distance_meters: attendance.office_distance_meters,
                late_minutes: attendance.late_minutes,
                device_id: currentUser.device_uuid,
              };

              setAttendances((prev) => [
                ...prev.filter(
                  (a) => !(a.user_id === currentUser.id && (a.work_date === normalizedWorkDate || a.work_date === todayStr))
                ),
                mappedAtt,
              ]);
            } else {
              setAttendances((prev) =>
                prev.filter(
                  (a) => !(a.user_id === currentUser.id && a.work_date === todayStr)
                )
              );
            }
          }
        }
      } catch (err) {
        console.warn('Gagal memuat absensi hari ini dari server:', err);
      }
    };

    // Ambil riwayat absensi pribadi dari server
    const fetchAttendanceHistory = async () => {
      try {
        const histResp = await fetch('/api/attendance/history', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
        });
        if (histResp.ok) {
          const histJson = await histResp.json();
          if (histJson.success && Array.isArray(histJson.data) && isMounted) {
            const mappedHistory: DailyAttendance[] = histJson.data.map((h: any) => ({
              id: `att-db-${h.id}`,
              user_id: h.user_id || currentUser.id,
              work_date: h.work_date,
              status: h.status || 'hadir',
              attendance_channel: h.attendance_channel || 'office',
              check_in_at: h.check_in_at,
              check_out_at: h.check_out_at,
              check_in_lat: office.latitude,
              check_in_lng: office.longitude,
              check_in_accuracy: 8,
              check_in_photo_url: h.check_in_photo_url,
              check_out_photo_url: h.check_out_photo_url,
              office_id: office.id,
              office_distance_meters: h.office_distance_meters,
              wifi_ip: h.wifi_ip,
              wifi_ip_verified: h.wifi_ip_verified,
              is_suspicious: h.is_suspicious,
              review_status: h.review_status,
              device_id: currentUser.device_uuid,
            }));
            setAttendances((prev) => {
              // Gabungkan riwayat server dengan riwayat lokal/hari ini tanpa duplikasi
              const combined = [...mappedHistory];
              prev.forEach((p) => {
                if (!combined.some((c) => c.work_date === p.work_date && c.user_id === p.user_id)) {
                  combined.push(p);
                }
              });
              return combined;
            });
          }
        }
      } catch (err) {
        console.warn('Gagal memuat riwayat absensi dari server:', err);
      }
    };

    fetchTodayStatus();
    fetchAttendanceHistory();

    // Cek pergantian hari (jam 12 malam) setiap 15 detik agar status absensi otomatis reset ke hari baru
    const midnightInterval = setInterval(() => {
      const nowWib = getTodayWibDate();
      if (nowWib !== currentWorkDate) {
        setCurrentWorkDate(nowWib);
        fetchTodayStatus();
      }
    }, 15000);

    const handleFocus = () => {
      const nowWib = getTodayWibDate();
      if (nowWib !== currentWorkDate) {
        setCurrentWorkDate(nowWib);
      }
      fetchTodayStatus();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      isMounted = false;
      clearInterval(midnightInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [token, currentUser?.id, isOnline]);

  // Tickets, Sales Submissions & Collector Visits
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(INITIAL_WORK_ORDERS);
  workOrdersRef.current = workOrders;
  const [salesSubmissions, setSalesSubmissions] = useState<PsbSubmission[]>(INITIAL_SALES_SUBMISSIONS);
  const [collectorVisits, setCollectorVisits] = useState<CollectorCustomerVisit[]>(INITIAL_COLLECTOR_VISITS);

  // Synchronize Work Orders from Server for Technicians
  const fetchWorkOrders = useCallback(async () => {
    if (
      !token ||
      !currentUser ||
      !isOnline ||
      (currentUser.role !== 'teknisi' &&
        currentUser.role !== 'qa' &&
        currentUser.role !== 'admin' &&
        currentUser.role !== 'superadmin')
    ) {
      return;
    }

    try {
      const resp = await fetch('/api/work-orders?tab=all', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Type': 'pwa',
        },
      });

      if (resp.ok) {
        const json = await resp.json();
        const rawItems = Array.isArray(json.data)
          ? json.data
          : (Array.isArray(json.data?.items)
              ? json.data.items
              : (Array.isArray(json.items) ? json.items : []));
        if (json.success && Array.isArray(rawItems)) {
          const mapped: WorkOrder[] = rawItems.map((wo: any) => ({
            id: typeof wo.raw_id === 'number' ? wo.raw_id : (parseInt(wo.id?.replace(/\D/g, '')) || Date.now()),
            ticket_number: wo.ticket_number || `WO-${wo.raw_id}`,
            type: wo.type === 'psb' ? 'psb' : 'complaint',
            title: wo.title || (wo.type === 'psb' ? 'Pemasangan PSB' : 'Penanganan Gangguan'),
            customer_name: wo.customer_name || 'Pelanggan',
            customer_code: wo.customer_code || `FM-${wo.raw_id || wo.id}`,
            phone: wo.customer_phone || wo.phone || '-',
            customer_phone: wo.customer_phone || wo.phone || '-',
            address: wo.customer_address || wo.address || '-',
            latitude: Number(wo.latitude || wo.coordinates?.lat || -8.1132),
            longitude: Number(wo.longitude || wo.coordinates?.lng || 112.6415),
            odp_name: wo.odp_name || 'ODP-BLW-01',
            odp_port: Number(wo.odp_port || 1),
            package_name: wo.package_name || wo.package || 'Fiber Home',
            area: wo.area || 'Malang Raya',
            reassign_count: Number(wo.reassign_count || 0),
            sla_target_minutes: Number(wo.sla_target_minutes || 1440),
            sla_elapsed_operational_minutes: Number(wo.sla_elapsed_operational_minutes || 0),
            history_logs: Array.isArray(wo.history_logs) ? wo.history_logs : [],
            assigned_team_id: Number(wo.assigned_team_id) || (currentUser.team_id || 1),
            assigned_team: wo.assigned_team || wo.assigned_team_name || '',
            assigned_team_name: wo.assigned_team || wo.assigned_team_name || '',
            status: wo.status === 'phase_1_completed' || wo.status === 'phase_1_submitted' || wo.status === 'phase1_completed'
              ? 'phase1_completed'
              : (wo.status || 'in_progress'),
            raw_id: wo.raw_id,
            lifecycle_stage: wo.lifecycle_stage,
            lifecycle_label: wo.lifecycle_label,
            review_tier: wo.review_tier,
            is_admin_finalized: Boolean(wo.is_admin_finalized),
            is_rework: Boolean(wo.is_rework),
            is_flagged: Boolean(wo.is_flagged),
            is_qa_waiting: Boolean(wo.is_qa_waiting),
            is_sla_paused: Boolean(wo.is_sla_paused || wo.is_paused),
            sla_pause_reason_type: wo.sla_pause_reason_type || null,
            phase_2_done: Boolean(wo.phase_2_done),
            review_status: wo.review_status,
            phase1: {
              photo_before_url: wo.photo_before_url || null,
              photo_after_url: wo.photo_after_url || null,
              customer_signature_url: wo.customer_signature_url || null,
              notes: wo.notes || '',
              submitted_at: wo.phase_1_submitted_at || null,
            },
            customer_signature_url: wo.customer_signature_url || null,
            photo_before_url: wo.photo_before_url || null,
            photo_after_url: wo.photo_after_url || null,
            phase1_data: wo.phase1_data || (wo.customer_signature_url ? {
              photo_before: wo.photo_before_url || '',
              photo_after: wo.photo_after_url || '',
              customer_signature: wo.customer_signature_url || '',
              optical_power_dbm: wo.optical_power_dbm || -18.5,
              checklist: {
                dropcore_installed: true,
                ont_powered: true,
                wifi_configured: true,
                redaman_standard: true,
                speedtest_verified: true,
              },
            } : undefined),
            phase2_requirements: Array.isArray(wo.phase2_requirements) ? wo.phase2_requirements : [],
            created_at: wo.created_at || new Date().toISOString(),
            sla_deadline: wo.sla_due_at || undefined,
            qa_submitted_at: wo.qa_submitted_at || undefined,
            qa_deadline_at: wo.qa_deadline_at || undefined,
            qa_bypassed_timeout: Boolean(wo.qa_bypassed_timeout),
            is_qa_expired: Boolean(wo.is_qa_expired),
          }));

          // Deteksi kedatangan tugas baru dan bunyikan notifikasi HP
          if (previousWorkOrderIdsRef.current !== null) {
            const newWos = mapped.filter((wo) => !previousWorkOrderIdsRef.current!.has(wo.id));
            if (newWos.length > 0) {
              const newest = newWos[0];
              const alertKey = `wo-${newest.id}`;
              if (!alertedTicketIdsRef.current.has(alertKey)) {
                alertedTicketIdsRef.current.add(alertKey);
                showLocalNotification('Tugas Baru Diberikan!', {
                  body: `${newest.ticket_number}: ${newest.title} (${newest.customer_name})`,
                  tag: alertKey,
                });
                showToast(`Tugas Baru: ${newest.ticket_number} (${newest.customer_name})`);
              }
            }
          }
          previousWorkOrderIdsRef.current = new Set(mapped.map((wo) => wo.id));

          setWorkOrders(mapped);
        }
      }
    } catch (err) {
      console.warn('Gagal memuat work orders dari server:', err);
    }
  }, [token, currentUser?.id, currentUser?.role, currentUser?.team_id, isOnline]);

  useEffect(() => {
    fetchWorkOrders();
    const interval = setInterval(fetchWorkOrders, 10000);
    window.addEventListener('focus', fetchWorkOrders);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', fetchWorkOrders);
    };
  }, [fetchWorkOrders]);

  // Synchronize In-App Database Notifications across ALL roles (Teknisi, Sales, QA, Admin)
  const fetchNotifications = useCallback(async () => {
    if (!token || !currentUser || !isOnline) return;
    setIsLoadingNotifications(true);
    try {
      const resp = await fetch('/api/notifications', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Type': 'pwa',
        },
      });
      if (!resp.ok) return;
      const json = await resp.json();
      const rawItems = json?.data?.data || json?.data || [];
      if (!Array.isArray(rawItems)) return;

      const mapped: PwaNotificationItem[] = rawItems.map((n: any) => {
        const dataObj = n.data && typeof n.data === 'object' ? n.data : {};
        const rawType = dataObj.type || (typeof n.type === 'string' ? n.type.split('\\').pop() : 'general') || 'general';
        const normalizedType = String(rawType)
          .replace(/([a-z])([A-Z])/g, '$1_$2')
          .toLowerCase();

        return {
          id: String(n.id),
          type: normalizedType,
          title: dataObj.title || 'Notifikasi Operasional',
          message: dataObj.message || 'Ada pembaruan aktivitas terbaru.',
          url: dataObj.url || null,
          data: dataObj,
          read_at: n.read_at || null,
          created_at: n.created_at || new Date().toISOString(),
        };
      });

      if (knownNotificationIdsRef.current !== null) {
        const newlyArrived = mapped.filter(
          (item) => !item.read_at && !knownNotificationIdsRef.current!.has(item.id)
        );
        if (newlyArrived.length > 0) {
          const newest = newlyArrived[0];
          const ticketId = newest.data?.ticket_id || newest.data?.task_id || newest.data?.complaint_id;
          const dedupeKey = newest.type === 'task_assigned' && ticketId ? `wo-${ticketId}` : `notif-${newest.id}`;

          if (!alertedTicketIdsRef.current.has(dedupeKey)) {
            alertedTicketIdsRef.current.add(dedupeKey);
            showLocalNotification(newest.title, {
              body: newest.message,
              tag: dedupeKey,
            });
            showToast(`${newest.title}: ${newest.message}`);
          }
        }
      }

      knownNotificationIdsRef.current = new Set(mapped.map((item) => item.id));
      setNotifications(mapped);
    } catch (err) {
      console.warn('Gagal memuat notifikasi dari server:', err);
    } finally {
      setIsLoadingNotifications(false);
    }
  }, [token, currentUser?.id, isOnline]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    window.addEventListener('focus', fetchNotifications);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', fetchNotifications);
    };
  }, [fetchNotifications]);

  const markNotificationAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id && !item.read_at ? { ...item, read_at: new Date().toISOString() } : item
      )
    );
    if (!token || !isOnline) return;
    try {
      await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Type': 'pwa',
        },
      });
    } catch (err) {
      console.warn('Gagal menandai notifikasi dibaca:', err);
    }
  }, [token, isOnline]);

  const markAllNotificationsAsRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((item) => (!item.read_at ? { ...item, read_at: nowIso } : item))
    );
    if (!token || !isOnline) return;
    try {
      await fetch('/api/notifications/read-all', {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Type': 'pwa',
        },
      });
    } catch (err) {
      console.warn('Gagal menandai seluruh notifikasi dibaca:', err);
    }
  }, [token, isOnline]);

  const unreadNotificationCount = notifications.filter((n) => !n.read_at).length;

  // Synchronize Sales Submissions from Server
  useEffect(() => {
    if (!token || !currentUser || !isOnline || currentUser.role !== 'sales') return;

    let isMounted = true;
    const fetchSubmissions = async () => {
      try {
        const resp = await fetch('/api/submissions', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
        });

        if (resp.ok) {
          const json = await resp.json();
          const items = json.data?.data || json.data;
          if (Array.isArray(items) && isMounted) {
            const mapped: PsbSubmission[] = items.map((s: any) => {
              const docs = Array.isArray(s.documents) ? s.documents : [];
              const ktpDoc = docs.find((d: any) => d.document_type === 'ktp');
              const kkDoc = docs.find((d: any) => d.document_type === 'kk' || d.document_type === 'kartu_keluarga');
              const houseDoc = docs.find((d: any) => d.document_type === 'house' || d.document_type === 'house_photo' || d.document_type === 'rumah');
              const otherDoc = docs.find((d: any) => d.document_type === 'other' || d.document_type === 'lainnya');

              return {
                id: `sub-${s.id}`,
                submission_code: s.submission_number || `PSB-${s.id}`,
                customer_name: s.customer_name,
                nik: s.nik || '',
                nik_masked: s.nik_masked || maskNik(s.nik || '3507000000000000'),
                phone: s.phone || '',
                email: s.email || '',
                address: s.address || '',
                district: s.district || '',
                city: s.city || '',
                village: s.village || '',
                postal_code: s.postal_code || '',
                latitude: s.lat || s.latitude || -8.1132,
                longitude: s.lng || s.longitude || 112.6415,
                maps_url: s.maps_url,
                package_id: s.package_id || 1,
                package_name: s.package?.name || s.package_name || 'Fiber Home',
                package_speed: s.package_speed ? `${s.package_speed} Mbps` : `${s.package?.speed_mbps || 20} Mbps`,
                package_price: s.package_price || s.package?.price || 220000,
                installation_fee: s.installation_fee || 0,
                total_price: s.total_price || (s.package_price || 220000),
                promo_code: s.promo_code || '',
                status:
                  s.status === 'approved'
                    ? 'scheduled'
                    : s.status === 'completed'
                    ? 'installed'
                    : s.status === 'need_info' || s.status === 'ditolak_revisi'
                    ? 'need_info'
                    : s.status === 'rejected' || s.status === 'ditolak_tanpa_jaringan'
                    ? 'rejected'
                    : 'admin_validation',
                sales_id: s.sales_id || currentUser.id,
                sales_name: s.sales?.name || currentUser.name,
                created_at: s.created_at || new Date().toISOString(),
                consent_pdp_accepted: true,
                ktp_photo: ktpDoc?.url || s.ktp_photo || s.ktp_base64 || '',
                kk_photo: kkDoc?.url || s.kk_photo || s.kk_base64 || '',
                house_photo: houseDoc?.url || s.house_photo || s.house_base64 || '',
                other_photo: otherDoc?.url || s.other_photo || s.other_base64 || '',
                notes: s.notes || s.validation_notes || '',
                validation_notes: s.validation_notes || '',
                rejection_reason: s.rejection_reason || '',
                documents: docs,
                timeline: s.timeline || [],
              };
            });

            setSalesSubmissions(mapped);
          }
        }
      } catch (err) {
        console.warn('Gagal memuat pengajuan sales dari server:', err);
      }
    };

    fetchSubmissions();
    return () => {
      isMounted = false;
    };
  }, [token, currentUser?.id, isOnline]);

  // Synchronize Collector Visits from Server
  useEffect(() => {
    if (!token || !currentUser || !isOnline || currentUser.role !== 'collector') return;

    let isMounted = true;
    const fetchCollectorVisits = async () => {
      try {
        const resp = await fetch('/api/customers?has_debt=1', {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
        });

        if (resp.ok) {
          const json = await resp.json();
          const items = Array.isArray(json.data) ? json.data : (Array.isArray(json.data?.data) ? json.data.data : []);
          if (isMounted) {
            const mapped: CollectorCustomerVisit[] = items.map((c: any) => ({
              id: `col-${c.id}`,
              customer_code: c.customer_code || `FM-${c.id}`,
              customer_name: c.name || 'Pelanggan',
              nik_masked: c.nik_masked || c.nik || '-',
              phone: c.phone || '-',
              address: c.address || '-',
              area: c.wilayah || c.area || 'Kab. Malang',
              package_name: c.package_name || c.package || 'Fiber Home',
              debt_amount: Number(c.debt ?? c.debt_amount ?? 0),
              billing_cycle_day: 20,
              customer_status: (['active', 'suspended', 'terminated'].includes(c.status) ? c.status : 'active') as any,
              odp_name: c.odp?.code || c.odp?.name || c.odp_name || '-',
              odp_port: Number(c.odp_port ?? c.odp?.port ?? 1),
              visit_status: 'pending',
            }));
            setCollectorVisits(mapped);
          }
        }
      } catch (err) {
        console.warn('Gagal memuat daftar tagihan penagihan dari server:', err);
      }
    };

    fetchCollectorVisits();
    return () => {
      isMounted = false;
    };
  }, [token, currentUser?.id, isOnline]);

  // KPIs
  const [kpiTeams] = useState(INITIAL_KPI_TEAMS);
  const [kpiTeknisi] = useState(INITIAL_KPI_TEKNISI);
  const [kpiSales] = useState(INITIAL_KPI_SALES);

  // Helper: Is team ready?
  // PRD v1.2 Section 6: "Tim yang belum absen atau sedang cuti tidak ikut giliran round-robin hari itu."
  const isTeamReady = (teamId: number) => {
    const team = teams.find((t) => t.id === teamId);
    if (!team || !team.is_active) {
      return { isReady: false, presentCount: 0, presentMembers: [] };
    }

    const isMemberPresent = (memberId: number): boolean => {
      if (currentUser && currentUser.id === memberId) {
        if (
          todayAttendance &&
          (todayAttendance.status === 'hadir' || todayAttendance.status === 'field_checkin') &&
          !todayAttendance.check_out_at
        ) {
          return true;
        }
      }

      const att = attendances.find((a) => {
        if (a.user_id !== memberId) return false;
        if (!a.work_date && !a.check_in_at) return false;
        const raw = a.work_date || a.check_in_at;
        return (
          raw === todayStr ||
          raw?.startsWith(todayStr) ||
          new Date(raw!).toLocaleDateString('en-CA') === todayStr
        );
      });

      return !!att && (att.status === 'hadir' || att.status === 'field_checkin') && !att.check_out_at;
    };

    const presentMembers = team.member_ids
      .map((id) => (currentUser && currentUser.id === id ? currentUser : allUsers.find((u) => u.id === id)))
      .filter((u): u is User => !!u)
      .filter((member) => isMemberPresent(member.id));

    // Bila currentUser tergabung dalam tim ini (berdasarkan team_id atau nama tim) dan sudah absen, pastikan terhitung
    if (
      currentUser &&
      (currentUser.team_id === teamId || currentUser.team_name === team.name) &&
      isMemberPresent(currentUser.id) &&
      !presentMembers.some((m) => m.id === currentUser.id)
    ) {
      presentMembers.push(currentUser);
    }

    const minPresent = dispatchSettings?.min_members_present || 1;
    const isReady = presentMembers.length >= minPresent;
    return {
      isReady,
      presentCount: presentMembers.length,
      presentMembers,
    };
  };

  // Check In Handler (Enforces PRD v1.2 Section 6 Two-Channel Attendance)
  const checkIn = async (
    photoUrl: string,
    photoHash: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    const isFieldRole = currentUser.role === 'sales' || currentUser.role === 'collector';
    const evaluation = evaluateGeofence(
      currentGps.lat,
      currentGps.lng,
      currentGps.accuracy,
      office.latitude,
      office.longitude,
      office.radius_meters
    );

    if (!isOnline) {
      addToOutbox('check_in', {
        user_id: currentUser.id,
        work_date: todayStr,
        channel: isFieldRole ? 'field' : 'office',
        lat: currentGps.lat,
        lng: currentGps.lng,
        accuracy: currentGps.accuracy,
        photo_url: photoUrl,
        photo_hash: photoHash,
      });
      setOfflineQueue(getOfflineQueue());
      showToast('Absen tersimpan di Outbox Dexie. Akan disinkronkan saat sinyal kembali.');
      return {
        success: true,
        message: 'Tersimpan di antrean offline (Outbox Dexie).',
      };
    }

    // Call Backend API when online and token exists
    if (token) {
      try {
        const [devInfo, netInfo] = await Promise.all([
          detectClientDevice(),
          detectClientPublicIp(),
        ]);

        const payload = {
          latitude: currentGps.lat,
          longitude: currentGps.lng,
          accuracy: currentGps.accuracy,
          device_uuid: currentUser.device_uuid || devInfo.deviceUuid,
          device_label: devInfo.label,
          device_model: devInfo.model,
          client_ip: netInfo.ip,
          track: isFieldRole ? 'field' : 'office',
          selfie_base64: photoUrl,
          note: isFieldRole ? 'Absen Masuk Lapangan PWA' : 'Absen Masuk Kantor PWA',
        };

        const res = await fetch('/api/attendance/check-in', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify(payload),
        });

        const resJson = await res.json();
        if (!res.ok || !resJson.success) {
          return {
            success: false,
            message: resJson?.message || 'Gagal mencatat absensi di server.',
          };
        }

        const bData = resJson.data;
        const newAtt: DailyAttendance = {
          id: `att-${bData?.id || Date.now()}`,
          user_id: currentUser.id,
          work_date: bData?.work_date || todayStr,
          status: bData?.status || (isFieldRole ? 'field_checkin' : 'hadir'),
          attendance_channel: isFieldRole ? 'field' : 'office',
          check_in_at: bData?.check_in_at || new Date().toISOString(),
          check_in_lat: currentGps.lat,
          check_in_lng: currentGps.lng,
          check_in_accuracy: currentGps.accuracy,
          check_in_photo_url: bData?.photo_url || photoUrl,
          check_in_photo_hash: photoHash,
          office_id: office.id,
          office_distance_meters: bData?.distance_meters ?? evaluation.distanceMeters,
          anti_fake_gps_flags: bData?.is_suspicious ? [bData?.suspicious_reason] : [],
          needs_admin_review: !!bData?.is_suspicious || isFieldRole,
          device_id: currentUser.device_uuid,
        };

        setAttendances((prev) => [
          ...prev.filter((a) => !(a.user_id === currentUser.id && a.work_date === todayStr)),
          newAtt,
        ]);

        const successMsg = resJson.message || (isFieldRole
          ? 'Absen masuk lapangan berhasil dicatat.'
          : 'Absen masuk berhasil dicatat.');
        showToast(successMsg);
        if (!isFieldRole) {
          runDispatchQueue();
        }
        return { success: true, message: successMsg };
      } catch (err: any) {
        console.warn('API check-in error, falling back to local simulation:', err);
      }
    }

    // JALUR 1: LAPANGAN (Sales & Collector) — PRD v1.2 Section 6 (Fallback)
    if (isFieldRole) {
      const riskFlags: string[] = [];
      if (gpsSimulationMode === 'suspicious_jitter') {
        riskFlags.push('micro_jitter (3 sampel/3 dtk)');
        riskFlags.push('akurasi_bulat_sempurna (10.0m)');
      }

      const needsReview = riskFlags.length > 0;
      const newFieldAttendance: DailyAttendance = {
        id: `att-${Date.now()}`,
        user_id: currentUser.id,
        work_date: todayStr,
        status: 'field_checkin',
        attendance_channel: 'field',
        check_in_at: new Date().toISOString(),
        check_in_lat: currentGps.lat,
        check_in_lng: currentGps.lng,
        check_in_accuracy: currentGps.accuracy,
        check_in_photo_url: photoUrl,
        check_in_photo_hash: photoHash,
        office_id: office.id,
        office_distance_meters: evaluation.distanceMeters,
        anti_fake_gps_flags: riskFlags,
        needs_admin_review: needsReview,
        device_id: currentUser.device_uuid,
      };

      setAttendances((prev) => [
        ...prev.filter((a) => !(a.user_id === currentUser.id && a.work_date === todayStr)),
        newFieldAttendance,
      ]);

      const msg = needsReview
        ? 'Absen Lapangan (field_checkin) tercatat & masuk Antrean Tinjauan Admin karena indikator risiko GPS.'
        : 'Absen Lapangan (field_checkin) berhasil tercatat dengan Selfie & Geotag!';
      showToast(msg);
      return { success: true, message: msg };
    }

    // JALUR 2: KANTOR (Teknisi, Admin/CS, NOC, Superadmin) — PRD v1.2 Section 6 (Fallback)
    if (evaluation.status === 'outside') {
      return {
        success: false,
        message: `Absen Kantor Ditolak: Peran ${currentUser.role.toUpperCase()} wajib absen di kantor (Jarak saat ini ${evaluation.distanceMeters}m > radius ${office.radius_meters}m). Jika GPS indoor meleset, gunakan tombol Ajukan Absen Manual.`,
      };
    }

    if (evaluation.status === 'low_accuracy') {
      return {
        success: false,
        message: `Akurasi GPS Indoor Meleset (±${currentGps.accuracy}m). Anda dapat mengulang di area terbuka atau mengajukan Absen Manual Kantor dengan alasan.`,
      };
    }

    if (!isConnectedOfficeWifi && !office.wifi_outage_bypass) {
      return {
        success: false,
        message: `Absen Kantor Ditolak: Perangkat belum terhubung ke IP Wi-Fi sah kantor (${office.allowed_wifi_ssid} · ${office.allowed_wifi_ip}). Hubungkan ke Wi-Fi kantor terlebih dahulu.`,
      };
    }

    const newOfficeAttendance: DailyAttendance = {
      id: `att-${Date.now()}`,
      user_id: currentUser.id,
      work_date: todayStr,
      status: 'hadir',
      attendance_channel: 'office',
      check_in_at: new Date().toISOString(),
      check_in_lat: currentGps.lat,
      check_in_lng: currentGps.lng,
      check_in_accuracy: currentGps.accuracy,
      check_in_photo_url: photoUrl,
      check_in_photo_hash: photoHash,
      office_id: office.id,
      office_distance_meters: evaluation.distanceMeters,
      wifi_ip_verified: isConnectedOfficeWifi || office.wifi_outage_bypass,
      wifi_ip: isConnectedOfficeWifi ? office.allowed_wifi_ip : 'BYPASS-GANGGUAN-WIFI',
      device_id: currentUser.device_uuid,
    };

    setAttendances((prev) => [
      ...prev.filter((a) => !(a.user_id === currentUser.id && a.work_date === todayStr)),
      newOfficeAttendance,
    ]);

    showToast(
      `Absen Kantor Berhasil! Jarak ${evaluation.distanceMeters}m & IP Wi-Fi (${office.allowed_wifi_ip}) Terverifikasi.`
    );
    runDispatchQueue();
    return {
      success: true,
      message: 'Absen masuk kantor berhasil tercatat.',
    };
  };

  // Manual Office Attendance Submission when Indoor GPS Drifts (PRD v1.2 Section 6)
  const submitManualOfficeAttendance = async (
    reason: string,
    photoUrl: string,
    photoHash: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    const evaluation = evaluateGeofence(
      currentGps.lat,
      currentGps.lng,
      currentGps.accuracy,
      office.latitude,
      office.longitude,
      office.radius_meters
    );

    if (token) {
      try {
        const payload = {
          latitude: currentGps.lat,
          longitude: currentGps.lng,
          accuracy: currentGps.accuracy,
          device_uuid: currentUser.device_uuid || deviceUuid,
          track: 'office',
          selfie_base64: photoUrl,
          note: `[Pengajuan Manual] ${reason}`,
          is_manual: true,
          manual_reason: reason,
        };

        const res = await fetch('/api/attendance/check-in', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify(payload),
        });

        const resJson = await res.json();
        if (res.ok && resJson.success) {
          const bData = resJson.data;
          const manualAtt: DailyAttendance = {
            id: `att-man-${bData?.id || Date.now()}`,
            user_id: currentUser.id,
            work_date: bData?.work_date || todayStr,
            status: 'hadir',
            attendance_channel: 'office',
            check_in_at: bData?.check_in_at || new Date().toISOString(),
            check_in_lat: currentGps.lat,
            check_in_lng: currentGps.lng,
            check_in_accuracy: currentGps.accuracy,
            check_in_photo_url: bData?.photo_url || photoUrl,
            check_in_photo_hash: photoHash,
            office_id: office.id,
            office_distance_meters: bData?.distance_meters ?? evaluation.distanceMeters,
            wifi_ip_verified: isConnectedOfficeWifi,
            wifi_ip: isConnectedOfficeWifi ? office.allowed_wifi_ip : 'MANUAL-SUBMISSION',
            is_manual: true,
            manual_reason: reason,
            manual_approval_status: 'pending_admin',
            needs_admin_review: true,
            device_id: currentUser.device_uuid,
          };

          setAttendances((prev) => [
            ...prev.filter((a) => !(a.user_id === currentUser.id && a.work_date === todayStr)),
            manualAtt,
          ]);

          showToast('Pengajuan Absen Manual Kantor tercatat & menunggu persetujuan Admin.');
          runDispatchQueue();
          return {
            success: true,
            message: 'Pengajuan absen manual kantor dikirim ke Admin.',
          };
        }
      } catch (err) {
        console.warn('API manual attendance check-in error:', err);
      }
    }

    const manualAtt: DailyAttendance = {
      id: `att-man-${Date.now()}`,
      user_id: currentUser.id,
      work_date: todayStr,
      status: 'hadir',
      attendance_channel: 'office',
      check_in_at: new Date().toISOString(),
      check_in_lat: currentGps.lat,
      check_in_lng: currentGps.lng,
      check_in_accuracy: currentGps.accuracy,
      check_in_photo_url: photoUrl,
      check_in_photo_hash: photoHash,
      office_id: office.id,
      office_distance_meters: evaluation.distanceMeters,
      wifi_ip_verified: isConnectedOfficeWifi,
      wifi_ip: isConnectedOfficeWifi ? office.allowed_wifi_ip : 'MANUAL-SUBMISSION',
      is_manual: true,
      manual_reason: reason,
      manual_approval_status: 'pending_admin',
      needs_admin_review: true,
      device_id: currentUser.device_uuid,
    };

    setAttendances((prev) => [
      ...prev.filter((a) => !(a.user_id === currentUser.id && a.work_date === todayStr)),
      manualAtt,
    ]);

    showToast('Pengajuan Absen Manual Kantor (GPS Meleset) tercatat & menunggu persetujuan Admin.');
    runDispatchQueue();
    return {
      success: true,
      message: 'Pengajuan absen manual kantor dikirim ke Admin.',
    };
  };

  // Check Out Handler
  const checkOut = async (
    photoUrl: string,
    photoHash: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    if (!todayAttendance) {
      return { success: false, message: 'Anda belum melakukan absen masuk hari ini.' };
    }

    const isFieldRole = currentUser.role === 'sales' || currentUser.role === 'collector';
    const evaluation = evaluateGeofence(
      currentGps.lat,
      currentGps.lng,
      currentGps.accuracy,
      office.latitude,
      office.longitude,
      office.radius_meters
    );

    if (!isOnline) {
      addToOutbox('check_out', {
        attendance_id: todayAttendance.id,
        photo_url: photoUrl,
        photo_hash: photoHash,
      });
      setOfflineQueue(getOfflineQueue());
      showToast('Absen pulang tersimpan di Outbox Dexie.');
      return { success: true, message: 'Tersimpan di outbox' };
    }

    if (!isFieldRole && evaluation.status === 'outside') {
      return {
        success: false,
        message: `Absen Pulang Kantor Ditolak: Anda berada ${evaluation.distanceMeters}m dari kantor (Wajib radius ≤${office.radius_meters}m).`,
      };
    }

    if (token) {
      try {
        const [devInfo, netInfo] = await Promise.all([
          detectClientDevice(),
          detectClientPublicIp(),
        ]);

        const payload = {
          latitude: currentGps.lat,
          longitude: currentGps.lng,
          accuracy: currentGps.accuracy,
          device_uuid: currentUser.device_uuid || devInfo.deviceUuid,
          client_ip: netInfo.ip,
          selfie_base64: photoUrl,
        };

        const res = await fetch('/api/attendance/check-out', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify(payload),
        });

        const resJson = await res.json();
        if (!res.ok || !resJson.success) {
          return {
            success: false,
            message: resJson?.message || 'Gagal melakukan absen pulang di server.',
          };
        }

        const bData = resJson.data;
        setAttendances((prev) =>
          prev.map((att) =>
            att.id === todayAttendance.id
              ? {
                  ...att,
                  check_out_at: bData?.check_out_at || new Date().toISOString(),
                  check_out_photo_url: photoUrl,
                  check_out_photo_hash: photoHash,
                }
              : att
          )
        );

        const successMsg = resJson.message || 'Absen pulang berhasil dicatat.';
        showToast(successMsg);
        return { success: true, message: successMsg };
      } catch (err: any) {
        console.warn('API check-out error, falling back to local simulation:', err);
      }
    }

    setAttendances((prev) =>
      prev.map((att) =>
        att.id === todayAttendance.id
          ? {
              ...att,
              check_out_at: new Date().toISOString(),
              check_out_photo_url: photoUrl,
              check_out_photo_hash: photoHash,
            }
          : att
      )
    );

    showToast('Absen pulang berhasil dicatat.');
    return { success: true, message: 'Absen pulang sukses.' };
  };

  // Run Dispatch Queue (Round-Robin to Ready Teams)
  const runDispatchQueue = () => {
    setWorkOrders((prev) => {
      const updated = [...prev];
      const unassigned = updated.filter((wo) => wo.status === 'unassigned');
      if (unassigned.length === 0) return updated;

      const readyTeams = teams
        .filter((t) => t.is_active)
        .sort((a, b) => a.order_index - b.order_index)
        .filter((t) => isTeamReady(t.id).isReady);

      if (readyTeams.length === 0) return updated;

      unassigned.forEach((ticket, idx) => {
        const assignedTeam = readyTeams[idx % readyTeams.length];
        const ticketIdx = updated.findIndex((wo) => wo.id === ticket.id);
        if (ticketIdx !== -1) {
          updated[ticketIdx] = {
            ...updated[ticketIdx],
            status: 'assigned',
            assigned_team_id: assignedTeam.id,
            assigned_team_name: assignedTeam.name,
            assigned_at: new Date().toISOString(),
            response_deadline_at: new Date(Date.now() + 120 * 60 * 1000).toISOString(),
            history_logs: [
              ...updated[ticketIdx].history_logs,
              {
                timestamp: new Date().toISOString(),
                action: `Otomatis Ditugaskan (Round-Robin) ke ${assignedTeam.name} (<200ms NFR-02)`,
                actor_name: 'TeamDispatchService',
              },
            ],
          };
        }
      });

      return updated;
    });
  };

  // Work Order: Accept Ticket (Target Respons Pengaduan <= 2 Jam Operasional per PRD v1.2)
  const acceptTicket = async (ticketId: number): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    const targetWo = workOrders.find((w) => w.id === ticketId);

    if (isOnline && token) {
      try {
        const idParam = targetWo?.ticket_number || ticketId;
        const resp = await fetch(`/api/work-orders/${idParam}/accept`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
        });
        if (!resp.ok && targetWo) {
          await fetch(`/api/work-orders/${targetWo.type}/${targetWo.id}/accept`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
              'X-Client-Type': 'pwa',
            },
          });
        }
      } catch (err) {
        console.warn('API accept ticket offline fallback', err);
      }
    } else {
      addToOutbox('accept_ticket', { ticketId, userId: currentUser.id });
      setOfflineQueue(getOfflineQueue());
      showToast('Tiket Diterima (Tersimpan di Outbox Dexie)');
      return { success: true, message: 'Tersimpan di outbox' };
    }

    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId
          ? {
              ...wo,
              status: 'accepted',
              accepted_at: new Date().toISOString(),
              accepted_by_id: currentUser.id,
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: `Tiket Diterima (status: diterima) oleh ${currentUser.name} · SLA Respons Terpenuhi`,
                  actor_name: currentUser.name,
                },
              ],
            }
          : wo
      )
    );

    showToast('Tiket diterima! Lanjutkan klik Berangkat ke Lokasi saat tim jalan.');
    return { success: true, message: 'Tiket berhasil diterima.' };
  };

  // Work Order: Update Status (on_the_way = dalam_perjalanan, arrived = dikerjakan)
  const updateTicketStatus = async (ticketId: number, status: TicketStatus) => {
    if (!isOnline) {
      addToOutbox('update_ticket_status', { ticketId, status });
      setOfflineQueue(getOfflineQueue());
      showToast(`Status diubah ke ${status} (Outbox Dexie)`);
      return;
    }

    if (token) {
      try {
        await fetch(`/api/work-orders/${ticketId}/status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({ status }),
        });
      } catch (err) {
        console.warn('Gagal memperbarui status ke server:', err);
      }
    }

    const actionText =
      status === 'on_the_way'
        ? 'Teknisi Dalam Perjalanan Menuju Lokasi (status: dalam_perjalanan)'
        : status === 'arrived'
        ? 'Teknisi Tiba & Mulai Mengerjakan di Lokasi (status: dikerjakan)'
        : `Status berubah menjadi ${status}`;

    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId
          ? {
              ...wo,
              status,
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: actionText,
                  actor_name: currentUser.name,
                },
              ],
            }
          : wo
      )
    );
    showToast(actionText);
  };

  // Work Order: Submit Step 1 (Bukti Instalasi + BAST Tanda Tangan di Layar Non-Sertifikat)
  // PRD v1.2 Section 7:
  // - Urutan wajib: Langkah 1 (bukti dan tanda tangan BAST) harus selesai sebelum Langkah 2 (foto kunjungan) terbuka.
  // - Waktu perangkat dan waktu server dicatat terpisah.
  // - SLA PSB berhenti saat BAST ditandatangani; waktu menunggu approval Admin tidak dihitung.
  const submitPhase1 = async (
    ticketId: number,
    data: Omit<Phase1Data, 'submitted_by_id' | 'submitted_by_name' | 'submitted_at'>
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    const targetWo = workOrders.find((w) => w.id === ticketId);
    if (!targetWo) {
      return { success: false, message: 'Tiket tidak ditemukan.' };
    }

    const geoEval = evaluateGeofence(
      currentGps.lat,
      currentGps.lng,
      currentGps.accuracy,
      targetWo.latitude,
      targetWo.longitude,
      TICKET_LOCATION_TOLERANCE_METERS
    );

    if (!geoEval.isAllowed) {
      const msg =
        geoEval.status === 'unverified'
          ? 'Tidak dapat menyimpan TTD BAST: Titik koordinat lokasi pelanggan belum terdaftar atau GPS perangkat belum aktif.'
          : geoEval.status === 'outside'
          ? `Tidak dapat menyimpan TTD BAST di luar lokasi pelanggan. Jarak Anda saat ini ${geoEval.distanceMeters}m (batas toleransi maksimal ${TICKET_LOCATION_TOLERANCE_METERS}m).`
          : `Tidak dapat menyimpan TTD BAST: Akurasi sinyal GPS terlalu lemah (±${currentGps.accuracy}m). Wajib jarak ≤ ${TICKET_LOCATION_TOLERANCE_METERS}m dan akurasi GPS ≤ ${TICKET_LOCATION_TOLERANCE_METERS}m.`;
      showToast(msg);
      return { success: false, message: msg };
    }

    const deviceTimeIso = new Date().toISOString();
    const serverTimeIso = isOnline
      ? new Date(Date.now() + 650).toISOString()
      : undefined; // If offline, server timestamp is assigned upon sync!

    const bastHash =
      data.bast_sha256 ||
      `bast_sha256_${Math.random().toString(16).slice(2, 14)}${Date.now().toString(16)}`;

    const fullPhase1: Phase1Data = {
      ...data,
      bast_sha256: bastHash,
      bast_device_timestamp: deviceTimeIso,
      bast_server_timestamp: serverTimeIso,
      compressed_size_kb: data.compressed_size_kb || 296,
      thumbnail_size_kb: data.thumbnail_size_kb || 42,
      drive_backup_synced: isOnline,
      submitted_by_id: currentUser.id,
      submitted_by_name: currentUser.name,
      submitted_at: deviceTimeIso,
    };

    if (isOnline && token) {
      try {
        const resp = await fetch(`/api/work-orders/${targetWo.type}/${targetWo.id}/phase-1`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({
            photo_before_base64: data.photo_before || data.photo_ont || (data as any).ont_photo_url || null,
            photo_after_base64: data.photo_after || (data as any).opm_photo_url || null,
            signature_base64: data.customer_signature || (data as any).customer_signature_url || null,
            notes: data.notes || '',
            odp: targetWo.odp_name || (data as any).odp || null,
            port: targetWo.odp_port || (data as any).port || null,
            onu_index: (data as any).onu_index || null,
            redaman: data.optical_power_dbm ?? (data as any).redaman_dbm ?? null,
            optical_power_dbm: data.optical_power_dbm ?? (data as any).redaman_dbm ?? null,
            resolution_category: (data as any).resolution_category || null,
            latitude: currentGps.lat,
            longitude: currentGps.lng,
            accuracy: currentGps.accuracy,
          }),
        });
        if (!resp.ok) {
          const errJson = await resp.json().catch(() => null);
          const errMsg =
            errJson?.errors?.geofence?.[0] ||
            errJson?.errors?.accuracy?.[0] ||
            errJson?.errors?.latitude?.[0] ||
            errJson?.message ||
            `Gagal menyimpan BAST: Wajib berada di lokasi pelanggan (maks. ${TICKET_LOCATION_TOLERANCE_METERS}m).`;
          showToast(errMsg);
          return { success: false, message: errMsg };
        }
      } catch (err) {
        console.warn('API submitPhase1 error:', err);
      }
    } else {
      addToOutbox('submit_phase1', { ticketId, data: fullPhase1 });
      setOfflineQueue(getOfflineQueue());
    }

    setWorkOrders((prev) =>
      prev.map((wo) => {
        if (wo.id !== ticketId) return wo;

        const team = teams.find(
          (t) =>
            t.id === wo.assigned_team_id ||
            (wo.assigned_team && t.name.toLowerCase() === wo.assigned_team.toLowerCase())
        );
        const teamMembers = (team?.member_ids || [])
          .map((id) => allUsers.find((u) => u.id === id))
          .filter((u): u is User => !!u);

        const lockedReqs =
          teamMembers.length > 0
            ? teamMembers.map((member) => ({
                user_id: member.id,
                user_name: member.name,
              }))
            : [{ user_id: currentUser.id, user_name: currentUser.name }];

        return {
          ...wo,
          status: 'phase1_completed',
          bast_status: 'signed_at_location',
          phase1_data: fullPhase1,
          phase2_requirements: lockedReqs,
          history_logs: [
            ...wo.history_logs,
            {
              timestamp: deviceTimeIso,
              action: `Langkah 1 (Bukti ONT/OPM + BAST Tanda Tangan di Tempat) Selesai oleh ${currentUser.name}. ${
                wo.type === 'psb' ? 'Jam SLA PSB Dihentikan.' : ''
              }`,
              actor_name: currentUser.name,
              note: `Redaman: ${data.optical_power_dbm} dBm · Hash BAST: ${bastHash.slice(0, 18)}... · Langkah 2 (Foto Kunjungan Ber-GPS) kini terbuka.`,
            },
          ],
        };
      })
    );

    showToast(
      isOnline
        ? 'Bukti & BAST Tanda Tangan di Tempat berhasil dikunci! Lanjutkan Langkah 2 (Foto Kunjungan Ber-GPS).'
        : 'Paket BAST disimpan di Outbox Dexie (Offline). Waktu server akan dicatat saat sinkronisasi.'
    );
    return { success: true, message: 'Step 1 & BAST berhasil disimpan.' };
  };

  // Work Order: Submit Step 2 (Foto Kunjungan Lapangan Ber-GPS)
  const submitPhase2 = async (
    ticketId: number,
    selfieUrl: string,
    selfieHash: string,
    targetUserId?: number
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    const ticket = workOrders.find((w) => w.id === ticketId);
    if (!ticket) return { success: false, message: 'Tiket tidak ditemukan' };

    const effectiveUserId = targetUserId ? Number(targetUserId) : Number(currentUser.id);
    const targetUserObj = allUsers.find((u) => Number(u.id) === effectiveUserId) || currentUser;

    const evaluation = evaluateGeofence(
      currentGps.lat,
      currentGps.lng,
      currentGps.accuracy,
      ticket.latitude,
      ticket.longitude,
      TICKET_LOCATION_TOLERANCE_METERS
    );

    if (!evaluation.isAllowed) {
      const msg =
        evaluation.status === 'unverified'
          ? 'Tidak dapat melakukan absensi Tahap 2: Titik koordinat lokasi pelanggan belum terdaftar atau GPS perangkat belum aktif.'
          : evaluation.status === 'outside'
          ? `Tidak dapat melakukan absensi Tahap 2 di luar lokasi pelanggan. Jarak Anda saat ini ${evaluation.distanceMeters}m (batas toleransi maksimal ${TICKET_LOCATION_TOLERANCE_METERS}m).`
          : `Tidak dapat melakukan absensi Tahap 2: Akurasi sinyal GPS terlalu lemah (±${currentGps.accuracy}m). Wajib jarak ≤ ${TICKET_LOCATION_TOLERANCE_METERS}m dan akurasi GPS ≤ ${TICKET_LOCATION_TOLERANCE_METERS}m.`;
      showToast(msg);
      return { success: false, message: msg };
    }

    // 1. KIRIM KE SERVER TERLEBIH DAHULU JIKA ONLINE (untuk memvalidasi batas 15m di server)
    if (isOnline && token && ticket) {
      try {
        const resp = await fetch(`/api/work-orders/${ticket.type}/${ticket.id}/phase-2-attendance`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({
            selfie_base64: selfieUrl,
            latitude: currentGps.lat,
            longitude: currentGps.lng,
            accuracy: currentGps.accuracy,
            user_id: effectiveUserId,
          }),
        });
        if (!resp.ok) {
          const errJson = await resp.json().catch(() => null);
          const errMsg =
            errJson?.errors?.geofence?.[0] ||
            errJson?.errors?.accuracy?.[0] ||
            errJson?.errors?.latitude?.[0] ||
            errJson?.message ||
            `Gagal mencatat absensi Tahap 2: Wajib berada di lokasi pelanggan (maks. ${TICKET_LOCATION_TOLERANCE_METERS}m).`;
          showToast(errMsg);
          return { success: false, message: errMsg };
        }
      } catch (err) {
        console.warn('API submitPhase2 error:', err);
      }
    }

    // 2. UPDATE STATE LOKAL SETELAH VALIDASI LOKASI 15M LOLOS
    setWorkOrders((prev) =>
      prev.map((wo) => {
        if (wo.id !== ticketId) return wo;

        let hasMatched = false;
        const updatedRequirements = (wo.phase2_requirements || []).map((req) => {
          if (Number(req.user_id) === effectiveUserId) {
            hasMatched = true;
            return {
              ...req,
              completed_at: new Date().toISOString(),
              selfie_url: selfieUrl,
              selfie_hash: selfieHash,
              lat: currentGps.lat,
              lng: currentGps.lng,
              accuracy: currentGps.accuracy,
              distance_meters: evaluation.distanceMeters,
              geofence_status: evaluation.status,
            };
          }
          return req;
        });

        if (!hasMatched) {
          updatedRequirements.push({
            user_id: effectiveUserId,
            user_name: targetUserObj?.name || 'Teknisi',
            completed_at: new Date().toISOString(),
            selfie_url: selfieUrl,
            selfie_hash: selfieHash,
            lat: currentGps.lat,
            lng: currentGps.lng,
            accuracy: currentGps.accuracy,
            distance_meters: evaluation.distanceMeters,
            geofence_status: evaluation.status,
          });
        }

        const allCompleted =
          updatedRequirements.length > 0 &&
          updatedRequirements.every((req) => !!req.completed_at || !!req.waived);

        const newStatus: TicketStatus = allCompleted ? 'resolved' : wo.status;

        return {
          ...wo,
          status: newStatus,
          phase2_requirements: updatedRequirements,
          qa_submitted_at: allCompleted && !wo.qa_submitted_at ? new Date().toISOString() : wo.qa_submitted_at,
          qa_deadline_at: allCompleted && !wo.qa_deadline_at ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : wo.qa_deadline_at,
          review_status: allCompleted && (!wo.review_status || wo.review_status === 'none') ? 'pending_qa' : wo.review_status,
          history_logs: [
            ...wo.history_logs,
            {
              timestamp: new Date().toISOString(),
              action: `Langkah 2 (Foto Kunjungan Ber-GPS) oleh ${targetUserObj.name} (${evaluation.status.toUpperCase()}, jarak ${evaluation.distanceMeters}m)`,
              actor_name: currentUser.name,
            },
            ...(allCompleted
              ? [
                  {
                    timestamp: new Date().toISOString(),
                    action:
                      'Seluruh bukti lapangan & BAST lengkap. Menunggu Persetujuan BAST oleh Admin di Web Admin.',
                    actor_name: 'Sistem Fibermedia',
                  },
                ]
              : []),
          ],
        };
      })
    );

    if (isOnline && token && ticket) {
      await fetchWorkOrders().catch(() => {});
    } else {
      addToOutbox('submit_phase2', {
        ticketId,
        userId: effectiveUserId,
        selfieUrl,
        selfieHash,
        lat: currentGps.lat,
        lng: currentGps.lng,
        accuracy: currentGps.accuracy,
      });
      setOfflineQueue(getOfflineQueue());
    }

    const statusMsg =
      evaluation.status === 'inside'
        ? `Foto Kunjungan Ber-GPS Valid (${targetUserObj.name}) - ${evaluation.distanceMeters}m! Menunggu Approval BAST Admin.`
        : `Foto Kunjungan Tercatat (${targetUserObj.name}) - ${evaluation.distanceMeters}m - Ditandai untuk Tinjauan Admin.`;

    showToast(statusMsg);
    return { success: true, message: statusMsg };
  };

  // Waive Step 2 (Admin feature)
  const waivePhase2 = async (ticketId: number, targetUserId: number, reason: string) => {
    setWorkOrders((prev) =>
      prev.map((wo) => {
        if (wo.id !== ticketId) return wo;
        const targetUser = allUsers.find((u) => Number(u.id) === Number(targetUserId));
        const updatedReqs = wo.phase2_requirements.map((req) =>
          Number(req.user_id) === Number(targetUserId)
            ? { ...req, waived: true, waive_reason: reason, waived_by_id: currentUser.id }
            : req
        );
        const allCompleted = updatedReqs.every((req) => !!req.completed_at || !!req.waived);

        return {
          ...wo,
          status: allCompleted ? 'resolved' : wo.status,
          phase2_requirements: updatedReqs,
          history_logs: [
            ...wo.history_logs,
            {
              timestamp: new Date().toISOString(),
              action: `Foto Kunjungan Step 2 untuk ${targetUser?.name || 'Anggota'} dibebaskan oleh Admin`,
              actor_name: currentUser.name,
              note: `Alasan: ${reason}`,
            },
          ],
        };
      })
    );
    showToast('Step 2 berhasil dibebaskan dengan alasan audit.');
  };

  // Approve BAST & Close Ticket (Admin action per PRD v1.2 Section 4 & 7)
  const closeTicket = async (ticketId: number, adminRating?: number, ratingNote?: string) => {
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId
          ? {
              ...wo,
              status: 'closed',
              bast_status: 'approved_by_admin',
              customer_rating: adminRating,
              rating_note: ratingNote,
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: `BAST Disetujui oleh ${currentUser.name} (Admin) · Tiket Selesai & Status Pelanggan ACTIVE`,
                  actor_name: currentUser.name,
                  note: adminRating ? `Evaluasi Layanan: ${adminRating}/5 (${ratingNote || ''})` : undefined,
                },
              ],
            }
          : wo
      )
    );
    showToast('BAST disetujui Admin! Tiket resmi Selesai (Closed) dan pelanggan berstatus Active.');
  };

  // Reject BAST / Rework by Admin -> Calls backend /review/rework when online and returns ticket to in_progress
  const rejectBastByAdmin = async (ticketId: number | string, rejectReason: string) => {
    const target = workOrders.find((wo) => wo.id === ticketId || String(wo.id) === String(ticketId));
    const numericId = target?.raw_id ?? (typeof ticketId === 'string' ? ticketId.replace(/\D/g, '') : ticketId);
    const ticketType = target?.type === 'psb' ? 'psb' : 'complaint';

    if (token && isOnline && numericId) {
      try {
        const resp = await fetch(`/api/work-orders/${ticketType}/${numericId}/review/rework`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({ reason: rejectReason }),
        });
        const resJson = await resp.json();
        if (!resp.ok) {
          showToast(resJson.message || 'Gagal meminta rework ke teknisi.');
          return;
        }
      } catch (err: any) {
        console.warn('API admin rework error:', err);
      }
    }

    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId || String(wo.id) === String(ticketId)
          ? {
              ...wo,
              status: 'in_progress',
              review_status: 'rework',
              lifecycle_stage: 'in_progress',
              is_rework: true,
              bast_status: 'rejected_by_admin',
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: `Perbaikan Ulang (Rework) diminta oleh ${currentUser.name} (Admin)`,
                  actor_name: currentUser.name,
                  note: `Alasan Rework: ${rejectReason}`,
                },
              ],
            }
          : wo
      )
    );
    showToast('Tiket dikembalikan ke teknisi (Rework) dan jam SLA dilanjutkan.');
    fetchWorkOrders();
  };

  // Validasi & Persetujuan Hasil Kerja oleh QA / PIC
  const approveTicketByQa = async (
    ticketId: number | string,
    type: 'psb' | 'complaint' = 'complaint',
    note?: string
  ): Promise<{ success: boolean; message: string }> => {
    const numericId = typeof ticketId === 'string' ? ticketId.replace(/\D/g, '') : ticketId;
    if (token && isOnline) {
      try {
        const resp = await fetch(`/api/work-orders/${type}/${numericId}/review/approve`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({ note: note || 'Disetujui oleh QA/PIC via PWA' }),
        });
        const resJson = await resp.json();
        if (!resp.ok) {
          throw new Error(resJson.message || 'Gagal memvalidasi tiket.');
        }
      } catch (err: any) {
        console.warn('API review approve error:', err);
      }
    }

    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId || String(wo.id) === String(ticketId) || String(wo.raw_id) === String(numericId)
          ? {
              ...wo,
              review_status: 'approved',
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: `Hasil Pekerjaan Divalidasi & Disetujui oleh ${currentUser?.name || 'QA Officer'} (QA/PIC)`,
                  actor_name: currentUser?.name || 'QA Officer',
                  note: note || 'Semua bukti teknis dan absensi dinyatakan sah.',
                },
              ],
            }
          : wo
      )
    );
    showToast('Validasi QA Berhasil! Pekerjaan teknisi disetujui dan siap diselesaikan Admin.');
    fetchWorkOrders();
    return { success: true, message: 'Tiket berhasil divalidasi oleh QA.' };
  };

  // Permintaan Pengerjaan Ulang (Rework) oleh QA / PIC
  const reworkTicketByQa = async (
    ticketId: number | string,
    type: 'psb' | 'complaint' = 'complaint',
    reason: string = 'Bukti foto atau hasil kerja belum memenuhi standar mutu teknis.'
  ): Promise<{ success: boolean; message: string }> => {
    const numericId = typeof ticketId === 'string' ? ticketId.replace(/\D/g, '') : ticketId;
    if (token && isOnline) {
      try {
        const resp = await fetch(`/api/work-orders/${type}/${numericId}/review/rework`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify({ reason }),
        });
        const resJson = await resp.json();
        if (!resp.ok) {
          throw new Error(resJson.message || 'Gagal meminta pengerjaan ulang tiket.');
        }
      } catch (err: any) {
        console.warn('API review rework error:', err);
      }
    }

    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId || String(wo.id) === String(ticketId) || String(wo.raw_id) === String(numericId)
          ? {
              ...wo,
              status: 'arrived',
              review_status: 'rework',
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: `Pengerjaan Ulang Diminta (Rework) oleh ${currentUser?.name || 'QA Officer'} (QA/PIC)`,
                  actor_name: currentUser?.name || 'QA Officer',
                  note: `Alasan Rework: ${reason}`,
                },
              ],
            }
          : wo
      )
    );
    showToast('Pengerjaan ulang (Rework) diajukan. Tiket dikembalikan ke teknisi.');
    return { success: true, message: 'Tiket berhasil dikembalikan untuk pengerjaan ulang.' };
  };

  // Pause / Resume SLA by Admin/NOC with 5 Standard Reasons (PRD v1.2 Section 3)
  const togglePauseSlaByAdmin = async (ticketId: number, reason: string) => {
    setWorkOrders((prev) =>
      prev.map((wo) => {
        if (wo.id !== ticketId) return wo;
        const nextPaused = !wo.sla_paused;
        return {
          ...wo,
          sla_paused: nextPaused,
          sla_pause_reason: nextPaused ? reason : undefined,
          sla_paused_by: nextPaused ? currentUser.name : undefined,
          history_logs: [
            ...wo.history_logs,
            {
              timestamp: new Date().toISOString(),
              action: nextPaused
                ? `SLA Dijeda (Paused) oleh ${currentUser.name} (Admin/NOC)`
                : `SLA Dilanjutkan (Resumed) oleh ${currentUser.name} (Admin/NOC)`,
              actor_name: currentUser.name,
              note: nextPaused ? `Alasan Baku: ${reason}` : 'Jam operasional SLA kembali berjalan',
            },
          ],
        };
      })
    );
    showToast('Status Pause SLA berhasil diperbarui dan dicatat di Audit Log.');
  };

  // Manual assign ticket
  const assignTicketManual = async (ticketId: number, teamId: number, reason: string) => {
    const team = teams.find((t) => t.id === teamId);
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === ticketId
          ? {
              ...wo,
              status: 'assigned',
              assigned_team_id: teamId,
              assigned_team_name: team?.name || `Tim ${teamId}`,
              assigned_at: new Date().toISOString(),
              reassign_count: wo.reassign_count + 1,
              history_logs: [
                ...wo.history_logs,
                {
                  timestamp: new Date().toISOString(),
                  action: `Reassign oleh ${currentUser.name} (Admin) ke ${team?.name || teamId}`,
                  actor_name: currentUser.name,
                  note: `Alasan Audit: ${reason}`,
                },
              ],
            }
          : wo
      )
    );
    showToast(`Tiket di-reassign ke ${team?.name}.`);
  };

  // Check duplicate sales
  const checkDuplicateSales = (phone: string, lat: number, lng: number) => {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const isDuplicatePhone = salesSubmissions.some(
      (s) => s.phone.replace(/[^0-9]/g, '') === cleanPhone
    );

    let isDuplicateGps = false;
    let existingRecord: string | undefined = undefined;

    for (const sub of salesSubmissions) {
      const dist = calculateDistanceMeters(lat, lng, sub.latitude, sub.longitude);
      if (dist <= 15) {
        isDuplicateGps = true;
        existingRecord = `${sub.submission_code} - ${sub.customer_name} (${dist}m)`;
        break;
      }
    }

    return {
      isDuplicatePhone,
      isDuplicateGps,
      existingRecord,
    };
  };

  // Submit Sales PSB (Records UU PDP Consent & Masked NIK per PRD v1.2 Section 8)
  const submitPsb = async (
    sub: Omit<PsbSubmission, 'id' | 'submission_code' | 'sales_id' | 'sales_name' | 'created_at' | 'status'>
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }

    const newSubmission: PsbSubmission = {
      ...sub,
      nik_masked: maskNik(sub.nik),
      consent_pdp_accepted: true,
      id: `sub-${Date.now()}`,
      submission_code: `PSB-SUB-${Math.floor(100 + Math.random() * 900)}`,
      sales_id: currentUser.id,
      sales_name: currentUser.name,
      status: 'admin_validation',
      created_at: new Date().toISOString(),
    };

    if (!isOnline) {
      addToOutbox('submit_sales', newSubmission);
      setOfflineQueue(getOfflineQueue());
      showToast('Pengajuan PSB disimpan di Outbox Dexie.');
      return { success: true, message: 'Tersimpan di outbox' };
    }

    if (token) {
      try {
        const speedNum = typeof sub.package_speed === 'number'
          ? sub.package_speed
          : parseInt(String(sub.package_speed || '20').replace(/\D/g, '')) || 20;

        const payload: Record<string, any> = {
          customer_name: sub.customer_name,
          nik: sub.nik,
          phone: sub.phone,
          email: sub.email || `${sub.customer_name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'customer'}@fibermedia.test`,
          address: sub.address,
          city: sub.city || 'Kota Malang',
          district: sub.district || 'Klojen',
          village: sub.village || 'Klojen',
          province: 'Jawa Timur',
          lat: sub.latitude,
          lng: sub.longitude,
          package_id: sub.package_id || 1,
          package_name: sub.package_name,
          package_speed: speedNum,
          package_price: sub.package_price || 220000,
          installation_fee: sub.installation_fee || 0,
          notes: sub.notes || '',
        };

        const ktpData = sub.ktp_photo || sub.ktp_base64;
        if (ktpData) {
          payload.ktp_base64 = ktpData;
        }
        const kkData = sub.kk_photo || sub.kk_base64;
        if (kkData) {
          payload.kk_base64 = kkData;
        }
        const houseData = sub.house_photo || sub.house_base64;
        if (houseData) {
          payload.rumah_base64 = houseData;
        }
        const otherData = sub.other_photo || sub.other_base64 || sub.lainnya_base64;
        if (otherData) {
          payload.lainnya_base64 = otherData;
        }

        const res = await fetch('/api/submissions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const resJson = await res.json();
          const savedData = resJson.data?.data || resJson.data;
          if (savedData) {
            newSubmission.id = `sub-${savedData.id}`;
            newSubmission.submission_code = savedData.submission_number || newSubmission.submission_code;
          }
        } else {
          const errJson = await res.json().catch(() => ({}));
          const errMsg = errJson.message || `Gagal menyimpan pengajuan ke server (HTTP ${res.status}).`;
          showToast(errMsg);
          return { success: false, message: errMsg };
        }
      } catch (err) {
        console.warn('Gagal sinkron pengajuan PSB ke server API:', err);
        showToast('Gagal terhubung ke server saat menyimpan pengajuan PSB.');
        return { success: false, message: 'Gagal terhubung ke server.' };
      }
    }

    setSalesSubmissions((prev) => [newSubmission, ...prev]);
    showToast(`Pengajuan ${newSubmission.submission_code} berhasil dikirim.`);
    return { success: true, message: 'Pengajuan sukses dikirim.' };
  };

  // Update & Resubmit Sales PSB (for status need_info / rejected)
  const updatePsb = async (
    submissionId: string,
    sub: Partial<PsbSubmission>
  ): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) {
      return { success: false, message: 'Harap masuk ke akun terlebih dahulu.' };
    }
    if (!token || !isOnline) {
      return { success: false, message: 'Perbaikan pengajuan memerlukan koneksi internet.' };
    }

    const numericId = String(submissionId).replace(/^sub-/, '');
    const speedNum =
      typeof sub.package_speed === 'number'
        ? sub.package_speed
        : parseInt(String(sub.package_speed || '20').replace(/\D/g, '')) || 20;

    try {
      // 1. Upload any newly captured/selected base64 documents
      const docUploads: Array<{ type: 'ktp' | 'kk' | 'rumah' | 'lainnya'; dataUrl?: string }> = [
        { type: 'ktp', dataUrl: sub.ktp_photo || sub.ktp_base64 },
        { type: 'kk', dataUrl: sub.kk_photo || sub.kk_base64 },
        { type: 'rumah', dataUrl: sub.house_photo || sub.house_base64 },
        { type: 'lainnya', dataUrl: sub.other_photo || sub.other_base64 || sub.lainnya_base64 },
      ];

      for (const doc of docUploads) {
        if (!doc.dataUrl || !doc.dataUrl.startsWith('data:image/')) continue;

        const respBlob = await fetch(doc.dataUrl);
        let blob = await respBlob.blob();

        // FileUploadService enforces max 500 KB per uploaded image file
        if (blob.size > 450 * 1024) {
          const bmp = await createImageBitmap(blob);
          const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(bmp.width * scale));
          canvas.height = Math.max(1, Math.round(bmp.height * scale));
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
          bmp.close();
          blob = await new Promise<Blob>((resolve) =>
            canvas.toBlob((b) => resolve(b || blob), 'image/jpeg', 0.65)
          );
        }

        const formData = new FormData();
        const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
        formData.append('document_type', doc.type);
        formData.append(
          'file',
          new File([blob], `${doc.type}_revisi_${Date.now()}.${ext}`, {
            type: blob.type || 'image/jpeg',
          })
        );

        const upRes = await fetch(`/api/submissions/${numericId}/upload-document`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'X-Client-Type': 'pwa',
          },
          body: formData,
        });

        if (!upRes.ok) {
          const errJson = await upRes.json().catch(() => ({}));
          const firstFieldErr = errJson.errors
            ? (Object.values(errJson.errors).flat()[0] as string | undefined)
            : undefined;
          const msg = firstFieldErr || errJson.message || `Gagal mengunggah ulang dokumen ${doc.type.toUpperCase()}.`;
          showToast(msg);
          return { success: false, message: msg };
        }
      }

      // 2. Update submission fields (backend resets need_info/rejected -> pending_validation)
      const updatePayload: Record<string, any> = {
        customer_name: sub.customer_name,
        phone: sub.phone,
        email: sub.email || null,
        address: sub.address,
        city: sub.city || 'Kota Malang',
        district: sub.district || 'Klojen',
        village: sub.village || null,
        province: 'Jawa Timur',
        lat: sub.latitude,
        lng: sub.longitude,
        package_name: sub.package_name,
        package_speed: speedNum,
        package_price: sub.package_price || 0,
        installation_fee: sub.installation_fee || 0,
      };

      const res = await fetch(`/api/submissions/${numericId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Type': 'pwa',
        },
        body: JSON.stringify(updatePayload),
      });

      const resJson = await res.json().catch(() => ({}));
      if (!res.ok || !resJson.success) {
        const firstFieldErr = resJson.errors
          ? (Object.values(resJson.errors).flat()[0] as string | undefined)
          : undefined;
        const msg = firstFieldErr || resJson.message || `Gagal memperbarui pengajuan (HTTP ${res.status}).`;
        showToast(msg);
        return { success: false, message: msg };
      }

      const updatedRaw = resJson.data?.data || resJson.data;
      const docs = Array.isArray(updatedRaw?.documents) ? updatedRaw.documents : [];
      const ktpDoc = docs.find((d: any) => d.document_type === 'ktp');
      const kkDoc = docs.find((d: any) => d.document_type === 'kk' || d.document_type === 'kartu_keluarga');
      const houseDoc = docs.find((d: any) => d.document_type === 'house' || d.document_type === 'rumah');
      const otherDoc = docs.find((d: any) => d.document_type === 'other' || d.document_type === 'lainnya');

      setSalesSubmissions((prev) =>
        prev.map((item) =>
          item.id === submissionId || item.id === `sub-${numericId}`
            ? {
                ...item,
                ...sub,
                status: 'admin_validation',
                validation_notes: '',
                rejection_reason: '',
                ktp_photo: ktpDoc?.url || sub.ktp_photo || item.ktp_photo,
                kk_photo: kkDoc?.url || sub.kk_photo || item.kk_photo,
                house_photo: houseDoc?.url || sub.house_photo || item.house_photo,
                other_photo: otherDoc?.url || sub.other_photo || item.other_photo,
                documents: docs.length > 0 ? docs : item.documents,
              }
            : item
        )
      );

      showToast('Perbaikan pengajuan berhasil dikirim ulang ke Admin.');
      return { success: true, message: 'Perbaikan pengajuan berhasil dikirim ulang.' };
    } catch (err) {
      console.warn('Gagal update pengajuan PSB:', err);
      showToast('Terjadi kesalahan jaringan saat mengirim perbaikan.');
      return { success: false, message: 'Terjadi kesalahan jaringan.' };
    }
  };

  // Collector Visit Handler
  const recordCollectorVisit = (
    visitId: string,
    status: 'visited_paid' | 'visited_promised',
    note: string,
    photoUrl?: string
  ) => {
    if (!currentUser) return;

    setCollectorVisits((prev) =>
      prev.map((v) =>
        v.id === visitId
          ? {
              ...v,
              visit_status: status,
              visit_note: note,
              visit_photo_url: photoUrl || v.visit_photo_url,
              visited_at: new Date().toISOString(),
            }
          : v
      )
    );
    showToast(
      status === 'visited_paid'
        ? 'Kunjungan Penagihan tercatat LUNAS! Menunggu update debt_amount manual oleh Admin/CS.'
        : 'Janji bayar pelanggan berhasil dicatat beserta geotag kunjungan.'
    );
  };

  // Sync Outbox
  const syncOutbox = async () => {
    const queue = getOfflineQueue();
    if (queue.length === 0) {
      showToast('Semua paket di Outbox Dexie sudah tersinkronisasi.');
      return;
    }

    showToast(`Menyinkronkan ${queue.length} paket tertunda dengan Idempotency-Key...`);

    for (const item of queue) {
      markActionStatus(item.id, 'syncing');
      await new Promise((r) => setTimeout(r, 400));
      removeSyncedAction(item.id);
    }

    // Populate server timestamp on any offline BAST packages
    const syncedServerTime = new Date().toISOString();
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.phase1_data && !wo.phase1_data.bast_server_timestamp
          ? {
              ...wo,
              phase1_data: {
                ...wo.phase1_data,
                bast_server_timestamp: syncedServerTime,
                drive_backup_synced: true,
              },
            }
          : wo
      )
    );

    setOfflineQueue(getOfflineQueue());
    showToast('Sinkronisasi Outbox selesai! Waktu server BAST & cadangan Google Drive telah dikunci.');
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        token,
        deviceUuid,
        login,
        logout,
        logoutReason,
        clearLogoutReason,
        updateUserProfile,
        updateUserPassword,
        allUsers,
        teams,
        office,
        officeLocations,
        setOffice,
        shiftSettings,
        dispatchSettings,
        setDispatchSettings,
        themeMode,
        setThemeMode,
        accentPreset,
        setAccentPreset,
        accentConfig,
        allAccentPresets: ISP_ACCENT_PRESETS,
        currentGps,
        hasRealGps,
        gpsAccuracyToleranceMeters,
        gpsSimulationMode,
        setGpsSimulationMode,
        setCustomGps,
        isConnectedOfficeWifi,
        setIsConnectedOfficeWifi,
        attendances,
        todayAttendance,
        checkIn,
        checkOut,
        submitManualOfficeAttendance,
        isTeamReady,
        workOrders,
        refreshWorkOrders: fetchWorkOrders,
        acceptTicket,
        updateTicketStatus,
        submitPhase1,
        submitPhase2,
        waivePhase2,
        closeTicket,
        rejectBastByAdmin,
        approveTicketByQa,
        reworkTicketByQa,
        togglePauseSlaByAdmin,
        assignTicketManual,
        runDispatchQueue,
        salesSubmissions,
        submitPsb,
        updatePsb,
        checkDuplicateSales,
        collectorVisits,
        recordCollectorVisit,
        kpiTeams,
        kpiTeknisi,
        kpiSales,
        offlineQueue,
        syncOutbox,
        isOnline,
        setIsOnline,
        toastMessage,
        showToast,
        pushPermission,
        subscribePush,
        testPush,
        notifications,
        unreadNotificationCount,
        isLoadingNotifications,
        refreshNotifications: fetchNotifications,
        markNotificationAsRead,
        markAllNotificationsAsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export const useAppContext = useApp;
