/**
 * Konfigurasi Sumber Ubin Peta Google Maps (Google Maps Tile Layers).
 * Digunakan secara seragam di seluruh Web Admin dan PWA Fibermedia-Ops.
 */
export const GOOGLE_MAPS_TILES = {
  streets: {
    url: 'https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps &bull; Fibermedia Ops',
    maxZoom: 20,
    subdomains: ['0', '1', '2', '3'],
    name: 'Google Streets',
  },
  satellite: {
    // lyrs=y adalah Google Hybrid (Foto Satelit definisi tinggi + garis jalan dan nama tempat)
    url: 'https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps Satelit &bull; Fibermedia Ops',
    maxZoom: 20,
    subdomains: ['0', '1', '2', '3'],
    name: 'Google Satelit (Hybrid)',
  },
  terrain: {
    url: 'https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps Medan (Terrain) &bull; Fibermedia Ops',
    maxZoom: 20,
    subdomains: ['0', '1', '2', '3'],
    name: 'Google Medan (Terrain)',
  },
} as const;

export type GoogleMapsTileMode = keyof typeof GOOGLE_MAPS_TILES;

export const getGoogleMapsTileConfig = (mode: GoogleMapsTileMode = 'streets') => {
  return GOOGLE_MAPS_TILES[mode] || GOOGLE_MAPS_TILES.streets;
};

/**
 * Menghasilkan tautan langsung untuk membuka koordinat di Aplikasi Google Maps resmi
 * (sangat berguna bagi teknisi lapangan untuk langsung memulai turn-by-turn navigation).
 */
export const getGoogleMapsNavigationUrl = (lat: number, lng: number, label?: string) => {
  if (label) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}+(${encodeURIComponent(label)})`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
};

export const getGoogleMapsDirectionsUrl = (destLat: number, destLng: number) => {
  return `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`;
};
