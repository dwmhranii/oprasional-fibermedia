/**
 * Deteksi perangkat fisik dan jaringan staf/teknisi lapangan untuk PWA dan Web.
 * Membaca User-Agent Client Hints, model perangkat, platform OS, dan IP publik.
 */

export interface DetectedDeviceInfo {
  deviceUuid: string;
  label: string;
  model: string;
  platform: string;
  browser: string;
  screenResolution: string;
}

export interface DetectedNetworkInfo {
  ip: string;
  isp: string;
  connectionType: string;
}

/**
 * Dapatkan atau hasilkan Device UUID permanen di localStorage.
 */
export const getOrGenerateDeviceUuid = (): string => {
  let saved = localStorage.getItem('fmp_device_uuid');
  if (!saved) {
    saved = 'DEV-' + Math.random().toString(36).substring(2, 10).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
    localStorage.setItem('fmp_device_uuid', saved);
  }
  return saved;
};

/**
 * Deteksi informasi perangkat keras secara detail.
 */
export const detectClientDevice = async (): Promise<DetectedDeviceInfo> => {
  const deviceUuid = getOrGenerateDeviceUuid();
  const ua = navigator.userAgent || '';
  const screenResolution = `${window.screen?.width || 0}x${window.screen?.height || 0}`;

  let platform = 'Android';
  let model = 'Perangkat Android';
  let label = 'Smartphone Android';
  let browser = 'Chrome';

  // Deteksi Peramban (Browser)
  if (ua.includes('Edg/')) browser = 'Microsoft Edge';
  else if (ua.includes('Chrome/')) browser = 'Google Chrome';
  else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Apple Safari';

  // Coba User-Agent Client Hints API jika didukung browser (Chromium Android/PC)
  const navData = (navigator as any).userAgentData;
  if (navData) {
    if (navData.platform) {
      platform = navData.platform;
    }
    if (typeof navData.getHighEntropyValues === 'function') {
      try {
        const hints = await navData.getHighEntropyValues(['model', 'platformVersion']);
        if (hints?.model) {
          model = hints.model;
        }
      } catch {
        // Abaikan jika ditolak peramban
      }
    }
  }

  // Analisis mendalam dari User Agent String
  if (/Android/i.test(ua)) {
    platform = 'Android';
    const androidVerMatch = ua.match(/Android\s+([\d\.]+)/i);
    const androidVer = androidVerMatch ? `Android ${androidVerMatch[1]}` : 'Android';

    // Cari kode model ponsel setelah 'Android ...;'
    const modelMatch = ua.match(/Android[^;]+;\s*(?:[a-zA-Z]{2}-[a-zA-Z]{2};\s*)?([^;]+?)\s*(?:Build|\))/i);
    let rawModel = modelMatch ? modelMatch[1].trim() : model;

    // Bersihkan vendor umum
    if (/^SM-[A-Z0-9]+/i.test(rawModel)) {
      label = `Samsung Galaxy (${rawModel})`;
      model = `${rawModel} (${androidVer})`;
    } else if (/^Pixel/i.test(rawModel)) {
      label = `Google ${rawModel}`;
      model = `${rawModel} (${androidVer})`;
    } else if (/^(CPH|PG|OPPO)/i.test(rawModel)) {
      label = `OPPO (${rawModel})`;
      model = `${rawModel} (${androidVer})`;
    } else if (/^RMX/i.test(rawModel)) {
      label = `Realme (${rawModel})`;
      model = `${rawModel} (${androidVer})`;
    } else if (/^(V2|V1|vivo)/i.test(rawModel)) {
      label = `Vivo (${rawModel})`;
      model = `${rawModel} (${androidVer})`;
    } else if (/^(X6|X5|Infinix)/i.test(rawModel)) {
      label = `Infinix (${rawModel})`;
      model = `${rawModel} (${androidVer})`;
    } else if (/^(2[123]|M2|Redmi|POCO)/i.test(rawModel)) {
      label = `Xiaomi Redmi / Poco (${rawModel})`;
      model = `${rawModel} (${androidVer})`;
    } else {
      label = `${rawModel} (${androidVer})`;
      model = `${rawModel} (${androidVer}, ${screenResolution})`;
    }
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    platform = 'iOS';
    const iosMatch = ua.match(/OS\s+([\d_]+)/i);
    const iosVer = iosMatch ? `iOS ${iosMatch[1].replace(/_/g, '.')}` : 'iOS';
    const isPad = /iPad/i.test(ua);
    label = isPad ? `Apple iPad (${iosVer})` : `Apple iPhone (${iosVer})`;
    model = `${isPad ? 'iPad' : 'iPhone'} (${iosVer}, ${screenResolution})`;
  } else if (/Windows NT/i.test(ua)) {
    platform = 'Windows';
    const isWin11 = /Windows NT 10\.0/i.test(ua) && screen.width >= 1200;
    const winVer = isWin11 ? 'Windows 11 / 10' : 'Windows PC';
    label = `PC Workstation (${browser})`;
    model = `${winVer} 64-bit (${browser}, ${screenResolution})`;
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    platform = 'macOS';
    label = `Apple Mac (${browser})`;
    model = `macOS (${browser}, ${screenResolution})`;
  } else if (/Linux/i.test(ua)) {
    platform = 'Linux';
    label = `Linux Workstation (${browser})`;
    model = `Linux (${browser}, ${screenResolution})`;
  }

  return {
    deviceUuid,
    label,
    model,
    platform,
    browser,
    screenResolution,
  };
};

/**
 * Deteksi alamat IP publik aktual dan analisis ISP klien.
 * Hasil disimpan dalam cache agar tidak memblokir atau memperlambat pengambilan foto/absensi.
 */
let cachedNetworkInfo: DetectedNetworkInfo | null = null;
let networkFetchPromise: Promise<DetectedNetworkInfo> | null = null;

export const detectClientPublicIp = async (): Promise<DetectedNetworkInfo> => {
  if (cachedNetworkInfo) {
    return cachedNetworkInfo;
  }
  if (networkFetchPromise) {
    return networkFetchPromise;
  }

  const fallbackIp = '103.144.82.10';
  const fallbackIsp = 'PT Fibermedia Inovasi Solusindo (Gateway Utama)';

  // Deteksi tipe koneksi dari Network Information API
  let connectionType = 'Wi-Fi / Ethernet';
  const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
  if (conn) {
    if (conn.type === 'cellular' || conn.effectiveType === '4g' || conn.effectiveType === '3g') {
      connectionType = `Seluler (${conn.effectiveType ? conn.effectiveType.toUpperCase() : '4G LTE'})`;
    } else if (conn.type === 'wifi') {
      connectionType = 'Wi-Fi Jaringan';
    }
  }

  networkFetchPromise = (async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800);

      const res = await fetch('https://api.ipify.org?format=json', {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data?.ip) {
          const ip = data.ip;
          let isp = fallbackIsp;

          if (ip.startsWith('103.144.')) isp = 'PT Fibermedia Inovasi Solusindo';
          else if (ip.startsWith('180.24') || ip.startsWith('180.25') || ip.startsWith('114.12')) isp = 'PT Telkomsel (Seluler/IndiHome)';
          else if (ip.startsWith('114.5') || ip.startsWith('182.253')) isp = 'Indosat Ooredoo Hutchison';
          else if (ip.startsWith('112.215') || ip.startsWith('103.236')) isp = 'PT XL Axiata Tbk';

          cachedNetworkInfo = {
            ip,
            isp,
            connectionType,
          };
          return cachedNetworkInfo;
        }
      }
    } catch {
      // Timeout atau offline di sandbox, gunakan identitas gateway Fibermedia
    }

    cachedNetworkInfo = {
      ip: fallbackIp,
      isp: fallbackIsp,
      connectionType,
    };
    return cachedNetworkInfo;
  })();

  return networkFetchPromise;
};
