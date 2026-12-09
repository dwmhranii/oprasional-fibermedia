import { useEffect, useRef } from 'react';

/**
 * Batas waktu diam (tanpa interaksi pengguna): 2 jam (120 menit).
 */
export const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000;
export const IDLE_TIMEOUT_MESSAGE =
  'Sesi Anda berakhir otomatis karena tidak ada interaksi selama 2 jam. Silakan login kembali.';

const ACTIVITY_THROTTLE_MS = 5_000;
const CHECK_INTERVAL_MS = 15_000;
const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

export function getLastActivityTimestamp(activityKey: string): number | null {
  try {
    const raw = localStorage.getItem(activityKey);
    if (!raw) return null;
    const parsed = parseInt(raw, 10);
    return Number.isNaN(parsed) ? null : parsed;
  } catch {
    return null;
  }
}

export function recordUserActivity(activityKey: string): number {
  const now = Date.now();
  try {
    localStorage.setItem(activityKey, String(now));
  } catch {
    // Abaikan jika storage penuh atau diblokir mode privat
  }
  return now;
}

export function clearUserActivity(activityKey: string): void {
  try {
    localStorage.removeItem(activityKey);
  } catch {
    // Abaikan
  }
}

export function isIdleExpired(
  activityKey: string,
  timeoutMs: number = IDLE_TIMEOUT_MS
): boolean {
  const lastAt = getLastActivityTimestamp(activityKey);
  if (lastAt === null) return false;
  return Date.now() - lastAt >= timeoutMs;
}

interface UseIdleTimeoutOptions {
  isAuthenticated: boolean;
  activityKey: string;
  tokenKey: string;
  onTimeout: () => void;
  onHeartbeat?: () => void | Promise<void>;
  timeoutMs?: number;
}

/**
 * Pantau interaksi nyata pengguna (mouse, sentuhan, keyboard, scroll).
 * Jika tidak ada interaksi selama >= 2 jam, panggil onTimeout otomatis.
 * Polling latar belakang tidak memengaruhi penghitung diam ini.
 */
export function useIdleTimeout({
  isAuthenticated,
  activityKey,
  tokenKey,
  onTimeout,
  onHeartbeat,
  timeoutMs = IDLE_TIMEOUT_MS,
}: UseIdleTimeoutOptions): void {
  const onTimeoutRef = useRef(onTimeout);
  const onHeartbeatRef = useRef(onHeartbeat);
  onTimeoutRef.current = onTimeout;
  onHeartbeatRef.current = onHeartbeat;

  const timedOutRef = useRef(false);
  const lastWriteRef = useRef<number>(0);
  const lastHeartbeatRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!isAuthenticated) {
      timedOutRef.current = false;
      return;
    }

    timedOutRef.current = false;

    const triggerTimeoutOnce = () => {
      if (timedOutRef.current) return;
      timedOutRef.current = true;
      clearUserActivity(activityKey);
      onTimeoutRef.current();
    };

    // Periksa saat mount apakah waktu diam >= 2 jam sudah terlampaui (mis. saat tab dibuka lagi)
    const existingActivity = getLastActivityTimestamp(activityKey);
    if (existingActivity !== null && Date.now() - existingActivity >= timeoutMs) {
      triggerTimeoutOnce();
      return;
    }

    // Inisialisasi stempel waktu aktivitas jika belum ada saat sesi baru dimulai
    if (existingActivity === null) {
      lastWriteRef.current = recordUserActivity(activityKey);
    } else {
      lastWriteRef.current = existingActivity;
    }
    lastHeartbeatRef.current = Date.now();

    const maybeSendHeartbeat = (lastActivityTs: number) => {
      const now = Date.now();
      const userRecentlyActive = now - lastActivityTs < HEARTBEAT_INTERVAL_MS;
      const dueForHeartbeat = now - lastHeartbeatRef.current >= HEARTBEAT_INTERVAL_MS;
      if (userRecentlyActive && dueForHeartbeat && onHeartbeatRef.current) {
        lastHeartbeatRef.current = now;
        Promise.resolve(onHeartbeatRef.current()).catch(() => {
          // Kegagalan jaringan tidak menghentikan pemantau lokal
        });
      }
    };

    const handleUserInteraction = () => {
      if (timedOutRef.current) return;
      const now = Date.now();
      // Pastikan sebelum memperbarui bahwa waktu sebelumnya belum terlewat (mis. perangkat bangun dari sleep)
      const storedLast = getLastActivityTimestamp(activityKey);
      if (storedLast !== null && now - storedLast >= timeoutMs) {
        triggerTimeoutOnce();
        return;
      }
      if (now - lastWriteRef.current >= ACTIVITY_THROTTLE_MS) {
        lastWriteRef.current = recordUserActivity(activityKey);
        maybeSendHeartbeat(lastWriteRef.current);
      }
    };

    const verifyIdleState = () => {
      if (timedOutRef.current) return;
      const storedLast = getLastActivityTimestamp(activityKey);
      if (storedLast === null) {
        lastWriteRef.current = recordUserActivity(activityKey);
        return;
      }
      if (Date.now() - storedLast >= timeoutMs) {
        triggerTimeoutOnce();
        return;
      }
      maybeSendHeartbeat(storedLast);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      verifyIdleState();
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === tokenKey && !e.newValue) {
        triggerTimeoutOnce();
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousedown',
      'mousemove',
      'keydown',
      'scroll',
      'touchstart',
      'pointerdown',
      'click',
    ];

    const listenerOptions: AddEventListenerOptions = { passive: true, capture: true };
    activityEvents.forEach((evt) => {
      window.addEventListener(evt, handleUserInteraction, listenerOptions);
    });
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageSync);

    const intervalId = window.setInterval(verifyIdleState, CHECK_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, handleUserInteraction, listenerOptions);
      });
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [isAuthenticated, activityKey, tokenKey, timeoutMs]);
}
