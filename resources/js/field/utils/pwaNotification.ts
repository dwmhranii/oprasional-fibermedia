/**
 * Fibermedia Field PWA - Client-Side Notification & Web Push Service
 * Mengatur perizinan notifikasi, langganan Web Push (VAPID), nada dering, dan getar HP teknisi.
 */

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Periksa apakah browser dan perangkat mendukung Notification & Service Worker Push
 */
export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/**
 * Dapatkan izin notifikasi saat ini
 */
export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isWebPushSupported()) return 'unsupported';
  return Notification.permission;
}

/**
 * Mainkan nada notifikasi menggunakan Web Audio API sintetis (tanpa perlu download file audio)
 */
export function playNotificationChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Dual-tone chime: D5 (587.33Hz) -> A5 (880Hz)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.28);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.18);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.45);
  } catch (e) {
    // Abaikan jika audio context dibatasi kebijakan autoplay
  }
}

/**
 * Getarkan perangkat (haptic pattern untuk panggilan tugas lapangan)
 */
export function vibrateDevice(pattern: number[] = [200, 100, 200, 100, 200]): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Abaikan
  }
}

/**
 * Ambil VAPID Public Key dari backend atau env
 */
export async function getVapidPublicKey(): Promise<string | null> {
  const envKey = (import.meta as any).env?.VITE_VAPID_PUBLIC_KEY;
  if (envKey) return envKey;

  try {
    const res = await fetch('/api/push-subscriptions/vapid-key');
    if (res.ok) {
      const data = await res.json();
      return data.publicKey || null;
    }
  } catch (err) {
    console.warn('Gagal mengambil VAPID public key:', err);
  }

  // Fallback public key dari konfigurasi default sistem
  return 'BD7I-HOdWJ2mx7B33WabxuhzhTSrIWNf9jBIZQesPZ1TQZo8BBPdy2S0Gxdb-EbykITdyAjuhoTsrGNojfYjRhc';
}

/**
 * Tampilkan notifikasi lokal secara langsung di sistem operasi / browser
 */
export async function showLocalNotification(
  title: string,
  options: NotificationOptions = {}
): Promise<boolean> {
  playNotificationChime();
  vibrateDevice();

  if (!isWebPushSupported() || Notification.permission !== 'granted') {
    return false;
  }

  try {
    // 1. Coba lewat ServiceWorker registration (didukung di Android Chrome PWA)
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && 'showNotification' in registration) {
        await registration.showNotification(title, {
          icon: '/logo-fibermedia-play.png',
          badge: '/logo-fibermedia.png',
          vibrate: [200, 100, 200],
          tag: 'fibermedia-field-notif',
          ...options,
        });
        return true;
      }
    }

    // 2. Fallback Notification API biasa
    new Notification(title, {
      icon: '/logo-fibermedia-play.png',
      ...options,
    });
    return true;
  } catch (e) {
    console.warn('Gagal memunculkan notifikasi lokal:', e);
    return false;
  }
}

/**
 * Daftarkan perangkat ke Web Push Notification (Sanctum Auth)
 */
export async function subscribeToPush(
  token?: string | null
): Promise<{ success: boolean; message: string }> {
  if (!isWebPushSupported()) {
    return { success: false, message: 'Browser ini tidak mendukung Web Push Notifications.' };
  }

  try {
    // 1. Minta izin notifikasi dari pengguna
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { success: false, message: 'Izin notifikasi ditolak oleh pengguna.' };
    }

    // 2. Ambil VAPID Public Key
    const vapidKey = await getVapidPublicKey();
    if (!vapidKey) {
      return { success: false, message: 'Kunci VAPID tidak tersedia.' };
    }

    // 3. Pastikan ServiceWorker aktif
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      const convertedVapidKey = urlBase64ToUint8Array(vapidKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey as any,
      });
    }

    // 4. Kirim endpoint & keys ke backend Laravel
    const authToken = token || localStorage.getItem('auth_token') || localStorage.getItem('token');
    const subJson = subscription.toJSON();

    const resp = await fetch('/api/push-subscriptions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Client-Type': 'pwa',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        endpoint: subJson.endpoint,
        keys: {
          p256dh: subJson.keys?.p256dh,
          auth: subJson.keys?.auth,
        },
        content_encoding: 'aesgcm',
      }),
    });

    if (!resp.ok) {
      console.warn('Backend gagal menyimpan push subscription:', resp.status);
    }

    // Konfirmasi suara dan getaran
    playNotificationChime();
    vibrateDevice([100, 50, 100]);

    return { success: true, message: 'Notifikasi tugas lapangan berhasil diaktifkan!' };
  } catch (error: any) {
    console.error('Gagal mengaktifkan Web Push PWA:', error);
    return {
      success: false,
      message: error?.message || 'Gagal mendaftarkan notifikasi push di perangkat ini.',
    };
  }
}

/**
 * Tes Notifikasi: Meminta backend mengirim notifikasi push & membunyikan HP
 */
export async function sendTestPushNotification(
  token?: string | null
): Promise<{ success: boolean; message: string }> {
  // Munculkan notifikasi lokal segera
  await showLocalNotification('Tes Notifikasi Fibermedia Field', {
    body: 'Notifikasi berhasil terhubung! Anda akan menerima peringatan saat ada tugas baru.',
  });

  const authToken = token || localStorage.getItem('auth_token') || localStorage.getItem('token');
  if (!authToken) {
    return { success: true, message: 'Notifikasi lokal berbunyi! Sesi login belum terhubung ke server.' };
  }

  try {
    const res = await fetch('/api/push-subscriptions/test', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-Client-Type': 'pwa',
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (res.ok) {
      const data = await res.json();
      return { success: true, message: data.message || 'Notifikasi server berhasil dikirim!' };
    }
  } catch (err: any) {
    console.warn('Gagal mengirim test push ke server:', err);
  }

  return { success: true, message: 'Notifikasi lokal aktif dan berbunyi.' };
}

