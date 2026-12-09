import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, ExternalLink } from 'lucide-react';
import { formatCoordinate } from '../lib/formatters';
import { GOOGLE_MAPS_TILES, GoogleMapsTileMode, getGoogleMapsNavigationUrl } from './mapTiles';

// Fix default leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export interface MapMarkerItem {
  id: string | number;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  status?: string;
  iconUrl?: string;
}

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  height?: string | number;
  className?: string;
  defaultTileMode?: GoogleMapsTileMode;
  onMarkerClick?: (marker: MapMarkerItem) => void;
}

function RecenterAutomatically({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

export const MapView: React.FC<MapViewProps> = ({
  center = [-8.1132, 112.6415],
  zoom = 14,
  markers = [],
  height = '400px',
  className = '',
  defaultTileMode = 'streets',
  onMarkerClick,
}) => {
  const [tileMode, setTileMode] = useState<GoogleMapsTileMode>(defaultTileMode);
  const activeTile = GOOGLE_MAPS_TILES[tileMode] || GOOGLE_MAPS_TILES.streets;

  return (
    <div
      style={{ height }}
      className={`relative w-full rounded-xl overflow-hidden border border-border shadow-xs z-0 ${className}`}
    >
      {/* Google Maps Layer Switcher */}
      <div className="absolute top-2 right-2 z-[1000] flex items-center bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs rounded-lg p-0.5 shadow-md border border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => setTileMode('streets')}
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
          onClick={() => setTileMode('satellite')}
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
        center={center}
        zoom={zoom}
        scrollWheelZoom={false}
        className="w-full h-full z-0"
      >
        <TileLayer
          key={tileMode}
          attribution={activeTile.attribution}
          url={activeTile.url}
          maxZoom={activeTile.maxZoom}
          subdomains={activeTile.subdomains || ['0', '1', '2', '3']}
        />
        <RecenterAutomatically center={center} />

        {markers.map((m) => (
          <Marker
            key={m.id}
            position={[m.lat, m.lng]}
            eventHandlers={{
              click: () => onMarkerClick?.(m),
            }}
          >
            <Popup>
              <div className="p-1 space-y-1">
                <div className="font-semibold text-sm">{m.title}</div>
                {m.subtitle && <div className="text-xs text-gray-500">{m.subtitle}</div>}
                <div className="text-xs text-gray-400 font-mono">
                  {formatCoordinate(m.lat, m.lng)}
                </div>
                <div className="pt-1.5 border-t border-slate-100">
                  <a
                    href={getGoogleMapsNavigationUrl(m.lat, m.lng, m.title)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-700 hover:underline font-semibold"
                  >
                    <span>Buka di Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};

export default MapView;
