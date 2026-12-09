import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { CustomerMap } from './CustomerMap';
import { MapPin } from 'lucide-react';

interface CustomerMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: {
    id?: number | string;
    customer_code?: string;
    name?: string;
    phone?: string;
    address?: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
    status?: string;
    odp?: {
      code?: string;
      name?: string;
      latitude?: number | null;
      longitude?: number | null;
      port?: number;
    } | null;
  } | null;
}

export const CustomerMapModal: React.FC<CustomerMapModalProps> = ({
  isOpen,
  onClose,
  customer,
}) => {
  if (!customer) return null;

  const lat = typeof customer.latitude === 'string' ? parseFloat(customer.latitude) : (customer.latitude ?? undefined);
  const lng = typeof customer.longitude === 'string' ? parseFloat(customer.longitude) : (customer.longitude ?? undefined);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl bg-white p-6 rounded-2xl shadow-2xl border border-slate-200">
        <DialogHeader className="pb-3 border-b border-slate-100">
          <DialogTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <span>Peta Lokasi Pelanggan</span>
              <span className="block text-xs font-normal text-slate-400">
                Visualisasi titik koordinat GPS instalasi Leaflet
              </span>
            </div>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Peta koordinat GPS pelanggan {customer.name}
          </DialogDescription>
        </DialogHeader>

        <div className="py-3">
          <CustomerMap
            lat={lat}
            lng={lng}
            customerName={customer.name}
            customerCode={customer.customer_code}
            customerPhone={customer.phone}
            address={customer.address}
            status={customer.status}
            odp={customer.odp || undefined}
            height="360px"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CustomerMapModal;

