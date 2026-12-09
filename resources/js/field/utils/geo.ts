import { GeofenceStatus } from '../types';

/**
 * Calculates the great circle distance between two points on the earth (specified in decimal degrees)
 * Returns distance in meters.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export const TICKET_LOCATION_TOLERANCE_METERS = 15;

/**
 * Evaluates geofence status based on strict requirements:
 * - Inside: distance <= radius (and accuracy <= radius)
 * - Outside: distance > radius
 * - Low Accuracy: GPS accuracy is worse than radius (e.g., accuracy > 15m), cannot guarantee real position
 * - Unverified: customer or office has no coordinates, or device GPS has not locked
 */
export function evaluateGeofence(
  currentLat: number,
  currentLng: number,
  currentAccuracy: number,
  targetLat: number,
  targetLng: number,
  radiusMeters: number = TICKET_LOCATION_TOLERANCE_METERS
): {
  distanceMeters: number;
  status: GeofenceStatus;
  isAllowed: boolean;
} {
  if (!targetLat || !targetLng || !Number.isFinite(targetLat) || !Number.isFinite(targetLng)) {
    return {
      distanceMeters: 0,
      status: 'unverified',
      isAllowed: false,
    };
  }

  if (
    !currentLat ||
    !currentLng ||
    !Number.isFinite(currentLat) ||
    !Number.isFinite(currentLng) ||
    !Number.isFinite(currentAccuracy) ||
    currentAccuracy <= 0
  ) {
    return {
      distanceMeters: 0,
      status: 'unverified',
      isAllowed: false,
    };
  }

  const distanceMeters = calculateDistanceMeters(
    currentLat,
    currentLng,
    targetLat,
    targetLng
  );

  // Wajib keduanya ketat: jarak <= radiusMeters DAN akurasi sinyal GPS <= radiusMeters
  if (currentAccuracy > radiusMeters) {
    return {
      distanceMeters,
      status: 'low_accuracy',
      isAllowed: false,
    };
  }

  if (distanceMeters <= radiusMeters) {
    return {
      distanceMeters,
      status: 'inside',
      isAllowed: true,
    };
  }

  return {
    distanceMeters,
    status: 'outside',
    isAllowed: false,
  };
}

/**
 * Standard test locations for rapid verification
 */
export const DEFAULT_OFFICE_COORDINATES = {
  name: 'Kantor Pusat Fibermedia Bululawang',
  latitude: -8.0820213,
  longitude: 112.6381638,
  radius_meters: 50,
};

export const SIMULATION_LOCATIONS = [
  {
    label: 'Di Dalam Kantor (Valid 12m)',
    lat: -8.08225,
    lng: 112.63882,
    accuracy: 8,
  },
  {
    label: 'Di Batas Geofence Kantor (42m)',
    lat: -8.08198,
    lng: 112.63895,
    accuracy: 12,
  },
  {
    label: 'Di Luar Radius Kantor (145m - Ditolak)',
    lat: -8.0811,
    lng: 112.6393,
    accuracy: 10,
  },
  {
    label: 'GPS Akurasi Rendah (Akurasi ±90m)',
    lat: -8.0823205,
    lng: 112.6387948,
    accuracy: 95,
  },
];
