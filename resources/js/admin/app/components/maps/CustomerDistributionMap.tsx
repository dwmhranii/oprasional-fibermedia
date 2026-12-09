import React, { useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';
import { MapPin, Navigation, ExternalLink, Users, Layers } from 'lucide-react';
import { createCustomerIcon } from '../../../../shared/ui/CustomerMap';
import { GOOGLE_MAPS_TILES, GoogleMapsTileMode, getGoogleMapsNavigationUrl } from '@shared/ui/mapTiles';

interface CustomerDistributionMapProps {
  customers: any[];
  height?: string | number;
  className?: string;
}

const RecenterToMarkers = ({ markers }: { markers: [number, number][] }) => {
  const map = useMap();
  React.useEffect(() => {
    if (markers.length > 0) {
      if (markers.length === 1) {
        map.setView(markers[0], 15);
      } else {
        const bounds = L.latLngBounds(markers);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
      }
    }
  }, [markers, map]);
  return null;
};

const activeCustomerIcon = createCustomerIcon('active');
const suspendedCustomerIcon = createCustomerIcon('suspended');
const otherCustomerIcon = createCustomerIcon('other');

const getCustomerStatusIcon = (status: string = 'active') => {
  if (status === 'active') return activeCustomerIcon;
  if (status === 'suspended') return suspendedCustomerIcon;
  return otherCustomerIcon;
};

export const CustomerDistributionMap: React.FC<CustomerDistributionMapProps> = ({
  customers,
  height = '560px',
  className = '',
}) => {
  const navigate = useNavigate();
  const [tileMode, setTileMode] = useState<GoogleMapsTileMode>('streets');
  const activeTile = GOOGLE_MAPS_TILES[tileMode];

  const validCustomers = useMemo(() => {
    return customers.filter((c) => {
      const lat = typeof c.latitude === 'string' ? parseFloat(c.latitude) : c.latitude;
      const lng = typeof c.longitude === 'string' ? parseFloat(c.longitude) : c.longitude;
      // Memvalidasi koordinat numerik yang berada di cakupan area operasional (Jawa Timur & sekitarnya: lat -9 s/d -6.5, lng 110.5 s/d 115.5)
      return (
        typeof lat === 'number' &&
        typeof lng === 'number' &&
        !isNaN(lat) &&
        !isNaN(lng) &&
        lat >= -9.0 &&
        lat <= -6.5 &&
        lng >= 110.5 &&
        lng <= 115.5
      );
    });
  }, [customers]);

  const markerCoords = useMemo<[number, number][]>(() => {
    return validCustomers.map((c) => [
      typeof c.latitude === 'string' ? parseFloat(c.latitude) : c.latitude,
      typeof c.longitude === 'string' ? parseFloat(c.longitude) : c.longitude,
    ]);
  }, [validCustomers]);

  const defaultCenterLat = -8.1132;
  const defaultCenterLng = 112.6415;

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-600" />
          <span>
            Menampilkan <strong className="text-slate-900 dark:text-white font-mono">{validCustomers.length}</strong> dari{' '}
            <strong className="text-slate-900 dark:text-white font-mono">{customers.length}</strong> pelanggan yang memiliki koordinat GPS
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Aktif
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Isolir
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Lainnya
          </span>
        </div>
      </div>

      <div
        style={{ height }}
        className="w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm relative z-0"
      >
        {/* Layer Switcher Google Maps */}
        <div className="absolute top-3 right-3 z-[1000] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs rounded-xl shadow-md border border-slate-200 dark:border-slate-800 p-1 flex items-center gap-1 text-[11px] font-medium">
          <Layers className="w-3.5 h-3.5 text-indigo-600 ml-1.5 mr-0.5" />
          <button
            type="button"
            onClick={() => setTileMode('streets')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-semibold ${
              tileMode === 'streets'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Google Jalan
          </button>
          <button
            type="button"
            onClick={() => setTileMode('satellite')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-semibold ${
              tileMode === 'satellite'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Satelit Hybrid
          </button>
        </div>

        <MapContainer
          center={[defaultCenterLat, defaultCenterLng]}
          zoom={13}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            key={tileMode}
            attribution={activeTile.attribution}
            url={activeTile.url}
            maxZoom={activeTile.maxZoom}
            subdomains={activeTile.subdomains || ['0', '1', '2', '3']}
          />

          {validCustomers.map((c) => {
            const lat = typeof c.latitude === 'string' ? parseFloat(c.latitude) : c.latitude;
            const lng = typeof c.longitude === 'string' ? parseFloat(c.longitude) : c.longitude;

            return (
              <Marker
                key={c.id}
                position={[lat, lng]}
                icon={getCustomerStatusIcon(c.status)}
              >
                <Popup>
                  <div className="text-xs space-y-2 p-1 min-w-[200px]">
                    <div>
                      <span className="font-mono text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">
                        {c.customer_code}
                      </span>
                      <h4 className="font-bold text-slate-900 mt-1 text-sm">{c.name}</h4>
                    </div>

                    <div className="space-y-0.5 text-[11px] text-slate-600">
                      {c.phone && <div className="font-mono">📞 {c.phone}</div>}
                      {(c.package || c.package_name) && <div>📦 {c.package || c.package_name}</div>}
                      {(c.odp_code || c.odp?.code) && <div>🔌 ODP: {c.odp_code || c.odp?.code} (Port #{c.odp_port || c.odp?.port || 1})</div>}
                      {c.address && <p className="text-slate-500 line-clamp-2 pt-0.5">{c.address}</p>}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {lat.toFixed(4)}, {lng.toFixed(4)}
                        </span>
                        <a
                          href={getGoogleMapsNavigationUrl(lat, lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-1"
                        >
                          <Navigation className="w-3 h-3" />
                          Buka Google Maps
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/customers/${c.id}`)}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center justify-center gap-1 w-full pt-1 border-t border-dashed border-slate-200"
                      >
                        Buka Detail Pelanggan <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          <RecenterToMarkers markers={markerCoords} />
        </MapContainer>
      </div>
    </div>
  );
};

export default CustomerDistributionMap;

