import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapPin, Navigation, Copy, Check, Info, ExternalLink, Layers } from 'lucide-react';
import { GOOGLE_MAPS_TILES, GoogleMapsTileMode, getGoogleMapsNavigationUrl } from './mapTiles';

// Fix for default Leaflet marker icon in React
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Crisp SVG DivIcons for Leaflet
export const createCustomerIcon = (status: string = 'active') => {
  const color = status === 'active' ? '#059669' : (status === 'suspended' ? '#d97706' : '#2563eb');
  return L.divIcon({
    className: 'leaflet-customer-pin',
    html: `
      <div style="position: relative; width: 32px; height: 36px;">
        <svg viewBox="0 0 24 30" width="32" height="36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 0C5.37258 0 0 5.37258 0 12C0 19.5 12 30 12 30C12 30 24 19.5 24 12C24 5.37258 18.6274 0 12 0Z" fill="${color}" stroke="#ffffff" stroke-width="2"/>
          <circle cx="12" cy="11" r="5" fill="#ffffff"/>
          <circle cx="12" cy="11" r="2.5" fill="${color}"/>
        </svg>
      </div>
    `,
    iconSize: [32, 36],
    iconAnchor: [16, 36],
    popupAnchor: [0, -36],
  });
};

export const odpIcon = L.divIcon({
  className: 'leaflet-odp-pin',
  html: `
    <div style="position: relative; width: 28px; height: 32px;">
      <svg viewBox="0 0 24 30" width="28" height="32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C5.37258 0 0 5.37258 0 12C0 19.5 12 30 12 30C12 30 24 19.5 24 12C24 5.37258 18.6274 0 12 0Z" fill="#6366f1" stroke="#ffffff" stroke-width="2"/>
        <rect x="7" y="7" width="10" height="8" rx="1.5" fill="#ffffff"/>
        <circle cx="9.5" cy="11" r="1" fill="#6366f1"/>
        <circle cx="14.5" cy="11" r="1" fill="#6366f1"/>
      </svg>
    </div>
  `,
  iconSize: [28, 32],
  iconAnchor: [14, 32],
  popupAnchor: [0, -32],
});

export const technicianIcon = L.divIcon({
  className: 'leaflet-technician-pin',
  html: `
    <div style="position: relative; width: 32px; height: 36px;">
      <svg viewBox="0 0 24 30" width="32" height="36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C5.37258 0 0 5.37258 0 12C0 19.5 12 30 12 30C12 30 24 19.5 24 12C24 5.37258 18.6274 0 12 0Z" fill="#f59e0b" stroke="#ffffff" stroke-width="2"/>
        <circle cx="12" cy="11" r="5" fill="#ffffff"/>
        <circle cx="12" cy="11" r="2.5" fill="#d97706"/>
      </svg>
    </div>
  `,
  iconSize: [32, 36],
  iconAnchor: [16, 36],
  popupAnchor: [0, -36],
});

export interface CustomerMapProps {
  lat?: number;
  lng?: number;
  customerName?: string;
  customerCode?: string;
  customerPhone?: string;
  address?: string;
  status?: string;
  odp?: {
    code?: string;
    name?: string;
    latitude?: number | null;
    longitude?: number | null;
    port?: number;
  };
  technicianPosition?: {
    lat?: number | null;
    lng?: number | null;
    name?: string;
    accuracy?: number;
  };
  onLocationSelect?: (lat: number, lng: number) => void;
  interactive?: boolean;
  height?: string | number;
  className?: string;
}

// Component to dynamically update map center when props change
const RecenterMap = ({ lat, lng, zoom = 15 }: { lat: number; lng: number; zoom?: number }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], zoom);
  }, [lat, lng, zoom, map]);
  return null;
};

export const CustomerMap: React.FC<CustomerMapProps> = ({
  lat,
  lng,
  customerName,
  customerCode,
  customerPhone,
  address,
  status = 'active',
  odp,
  technicianPosition,
  onLocationSelect,
  interactive = false,
  height = '320px',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);
  const [tileMode, setTileMode] = useState<GoogleMapsTileMode>('streets');
  const activeTile = GOOGLE_MAPS_TILES[tileMode] || GOOGLE_MAPS_TILES.streets;

  const isValidCoord = (n?: number) => typeof n === 'number' && !isNaN(n) && n !== 0;
  const hasCustomerCoords = isValidCoord(lat) && isValidCoord(lng);
  const hasOdpCoords = isValidCoord(odp?.latitude ?? undefined) && isValidCoord(odp?.longitude ?? undefined);
  const hasTechCoords = isValidCoord(technicianPosition?.lat ?? undefined) && isValidCoord(technicianPosition?.lng ?? undefined);

  const defaultCenterLat = -8.1132;
  const defaultCenterLng = 112.6415;

  let centerLat = defaultCenterLat;
  let centerLng = defaultCenterLng;

  if (hasCustomerCoords && hasTechCoords) {
    centerLat = (lat! + technicianPosition!.lat!) / 2;
    centerLng = (lng! + technicianPosition!.lng!) / 2;
  } else if (hasCustomerCoords) {
    centerLat = lat!;
    centerLng = lng!;
  } else if (hasOdpCoords) {
    centerLat = odp!.latitude!;
    centerLng = odp!.longitude!;
  } else if (hasTechCoords) {
    centerLat = technicianPosition!.lat!;
    centerLng = technicianPosition!.lng!;
  }

  const MapEvents = () => {
    useMapEvents({
      click(e) {
        if (interactive && onLocationSelect) {
          onLocationSelect(
            Number(e.latlng.lat.toFixed(7)),
            Number(e.latlng.lng.toFixed(7))
          );
        }
      },
    });
    return null;
  };

  const handleCopyCoords = () => {
    if (hasCustomerCoords) {
      navigator.clipboard.writeText(`${lat}, ${lng}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenGoogleMaps = () => {
    if (hasCustomerCoords) {
      if (hasTechCoords) {
        window.open(
          `https://www.google.com/maps/dir/?api=1&origin=${technicianPosition!.lat},${technicianPosition!.lng}&destination=${lat},${lng}`,
          '_blank'
        );
      } else {
        window.open(`https://maps.google.com/?q=${lat},${lng}`, '_blank');
      }
    }
  };

  if (!hasCustomerCoords && !hasTechCoords && !interactive) {
    return (
      <div
        style={{ height }}
        className={`flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6 text-slate-500 text-center ${className}`}
      >
        <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
          <MapPin className="w-6 h-6" />
        </div>
        <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">Lokasi GPS Pelanggan Belum Tersedia</p>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Pelanggan ini belum memiliki catatan titik koordinat GPS (Latitude / Longitude).
        </p>
      </div>
    );
  }

  return (
    <div className={`space-y-2.5 ${className}`}>
      <div
        style={{ height }}
        className="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xs relative z-0"
      >
        {/* Google Maps Layer Switcher */}
        <div className="absolute top-2.5 right-2.5 z-[400] flex items-center bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs rounded-lg p-0.5 shadow-md border border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setTileMode('streets');
            }}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              tileMode === 'streets'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Google Jalan
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setTileMode('satellite');
            }}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              tileMode === 'satellite'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Satelit
          </button>
        </div>

        <MapContainer
          center={[centerLat, centerLng]}
          zoom={hasCustomerCoords && hasTechCoords ? 13 : hasCustomerCoords && hasOdpCoords ? 14 : 15}
          scrollWheelZoom={interactive}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            key={tileMode}
            attribution={activeTile.attribution}
            url={activeTile.url}
            maxZoom={activeTile.maxZoom}
            subdomains={activeTile.subdomains || ['0', '1', '2', '3']}
          />
          <MapEvents />

          {/* ODP Location Marker (if available) */}
          {hasOdpCoords && (
            <Marker position={[odp!.latitude!, odp!.longitude!]} icon={odpIcon}>
              <Popup>
                <div className="text-xs space-y-1 p-0.5">
                  <div className="font-bold text-indigo-700 flex items-center gap-1">
                    <span>ODP: {odp?.code || odp?.name || 'Master ODP'}</span>
                  </div>
                  {odp?.port && (
                    <div className="text-[11px] text-slate-600">Port Distribusi: #{odp.port}</div>
                  )}
                  <div className="text-[10px] text-slate-400 font-mono">
                    {odp!.latitude}, {odp!.longitude}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Connection Polyline between Customer and ODP */}
          {hasCustomerCoords && hasOdpCoords && (
            <Polyline
              positions={[
                [lat!, lng!],
                [odp!.latitude!, odp!.longitude!],
              ]}
              pathOptions={{
                color: '#6366f1',
                weight: 3,
                dashArray: '6, 6',
                opacity: 0.8,
              }}
            />
          )}

          {/* Connection Polyline between Technician and Customer */}
          {hasCustomerCoords && hasTechCoords && (
            <Polyline
              positions={[
                [technicianPosition!.lat!, technicianPosition!.lng!],
                [lat!, lng!],
              ]}
              pathOptions={{
                color: '#f59e0b',
                weight: 3,
                dashArray: '6, 8',
                opacity: 0.85,
              }}
            />
          )}

          {/* Technician Location Marker */}
          {hasTechCoords && (
            <Marker
              position={[technicianPosition!.lat!, technicianPosition!.lng!]}
              icon={technicianIcon}
            >
              <Popup>
                <div className="text-xs space-y-1 p-1 min-w-[160px]">
                  <div className="font-bold text-amber-600 flex items-center gap-1">
                    <span>Posisi Teknisi ({technicianPosition?.name || 'Anda'})</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono">
                    {technicianPosition!.lat?.toFixed(6)}, {technicianPosition!.lng?.toFixed(6)}
                    {technicianPosition?.accuracy ? ` (±${technicianPosition.accuracy}m)` : ''}
                  </div>
                  <div className="text-[10px] text-emerald-600 font-medium pt-1 border-t border-slate-100">
                    Posisi GPS Terkini
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Customer Location Marker */}
          {hasCustomerCoords && (
            <Marker
              position={[lat!, lng!]}
              icon={createCustomerIcon(status)}
              draggable={interactive}
              eventHandlers={{
                dragend: (e) => {
                  if (interactive && onLocationSelect) {
                    const p = e.target.getLatLng();
                    onLocationSelect(
                      Number(p.lat.toFixed(7)),
                      Number(p.lng.toFixed(7))
                    );
                  }
                },
              }}
            >
              <Popup>
                <div className="text-xs space-y-1.5 p-1 min-w-[180px]">
                  <div>
                    {customerCode && (
                      <span className="font-mono text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">
                        {customerCode}
                      </span>
                    )}
                    <h4 className="font-bold text-slate-900 mt-1 text-sm">{customerName || 'Pelanggan'}</h4>
                  </div>
                  {customerPhone && (
                    <div className="text-[11px] text-slate-600 font-mono">
                      📞 {customerPhone}
                    </div>
                  )}
                  {address && (
                    <p className="text-[11px] text-slate-600 leading-snug">{address}</p>
                  )}
                  {odp && (
                    <div className="text-[10px] text-indigo-700 font-medium pt-1 border-t border-slate-100">
                      ODP: {odp.code || odp.name} {odp.port ? `(Port #${odp.port})` : ''}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-400 font-mono pt-1">
                    {lat}, {lng}
                  </div>
                  {hasCustomerCoords && (
                    <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800">
                      <a
                        href={getGoogleMapsNavigationUrl(lat!, lng!, customerName)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        <span>Buka di Google Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          )}

          <RecenterMap lat={centerLat} lng={centerLng} />
        </MapContainer>

        {interactive && (
          <div className="absolute top-2 right-2 z-[400] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-2.5 py-1.5 rounded-lg shadow-sm border border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 flex items-center gap-1.5 pointer-events-none">
            <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>Klik peta atau geser pin untuk menentukan koordinat</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {hasCustomerCoords ? (
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-mono text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                Pelanggan: {lat}, {lng}
              </span>
              <button
                type="button"
                onClick={handleCopyCoords}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ml-1 p-0.5 rounded transition-colors"
                title="Salin Koordinat"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={getGoogleMapsNavigationUrl(lat!, lng!, customerName)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-semibold ml-1.5"
                title="Buka rute navigasi di Google Maps"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <span className="text-slate-400 italic text-[11px]">
              {interactive ? 'Belum ada titik dipilih' : 'Koordinat belum disetel'}
            </span>
          )}

          {hasTechCoords && (
            <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1 text-amber-800 dark:text-amber-200 font-mono text-[11px]">
              <span className="w-2 h-2 rounded-full bg-amber-500"></span>
              <span>Teknisi: {technicianPosition!.lat?.toFixed(5)}, {technicianPosition!.lng?.toFixed(5)}</span>
            </div>
          )}

          {hasOdpCoords && (
            <span className="text-[11px] text-indigo-600 font-medium bg-indigo-50 border border-indigo-100 rounded-lg px-2 py-1">
              Terhubung ke {odp?.code || odp?.name}
            </span>
          )}
        </div>

        {hasCustomerCoords && (
          <button
            type="button"
            onClick={handleOpenGoogleMaps}
            className="inline-flex items-center px-3 py-1.5 rounded-lg border border-indigo-200 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 font-medium text-xs transition-colors h-8 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 mr-1.5" />
            {hasTechCoords ? 'Rute Navigasi Google Maps' : 'Buka di Google Maps'}
          </button>
        )}
      </div>
    </div>
  );
};

export default CustomerMap;

