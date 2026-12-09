export interface ParsedCoordinates {
  lat: number;
  lng: number;
}

/**
 * Mengekstrak koordinat Latitude & Longitude dari berbagai format tautan Google Maps,
 * Sharelock WhatsApp, atau teks koordinat langsung (contoh: "-8.1132, 112.6415").
 */
export function parseGoogleMapsCoordinates(input: string): ParsedCoordinates | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    decoded = trimmed;
  }

  // 1. Format !3d<lat>!4d<lng> (pin tempat presisi Google Maps)
  const pinMatch = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i);
  if (pinMatch) {
    const lat = parseFloat(pinMatch[1]);
    const lng = parseFloat(pinMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 2. Format query parameter ?q=<lat>,<lng> atau &q= / &ll= / &query= / &center= / &destination=
  const queryMatch = decoded.match(
    /(?:[?&](?:q|ll|query|center|destination|sll|daddr)=)(?:loc:)?\s*(-?\d+(?:\.\d+)?)\s*[,+]\s*(-?\d+(?:\.\d+)?)/i
  );
  if (queryMatch) {
    const lat = parseFloat(queryMatch[1]);
    const lng = parseFloat(queryMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 3. Format /@<lat>,<lng> atau @<lat>,<lng>
  const atMatch = decoded.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 4. Format /place/<lat>,<lng> atau /search/<lat>,<lng>
  const pathMatch = decoded.match(/\/(?:place|search|dir)\/(-?\d+(?:\.\d+)?)\s*[,+]\s*(-?\d+(?:\.\d+)?)/i);
  if (pathMatch) {
    const lat = parseFloat(pathMatch[1]);
    const lng = parseFloat(pathMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  // 5. Koordinat mentah langsung: "-8.1132, 112.6415" atau "Lat: -8.1132 Lng: 112.6415"
  const rawMatch = decoded.match(/(-?\d{1,2}\.\d{3,})\s*[,;/\s]\s*(-?\d{2,3}\.\d{3,})/);
  if (rawMatch) {
    const lat = parseFloat(rawMatch[1]);
    const lng = parseFloat(rawMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }

  return null;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}
