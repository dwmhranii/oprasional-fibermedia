import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './dialog';
import { Button } from './button';
import { ExternalLink, Download } from 'lucide-react';

interface ImagePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  title?: string;
  headerBadge?: React.ReactNode;
  footerExtra?: React.ReactNode;
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  title = 'Pratinjau Dokumen',
  headerBadge,
  footerExtra,
}) => {
  const [hasError, setHasError] = useState(false);
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);

  // Normalize image URL so local/storage paths resolve relative to current host
  const resolvedUrl = React.useMemo(() => {
    if (!imageUrl) return '';
    const normalized = imageUrl.replace(/\\/g, '/');
    const storageIdx = normalized.indexOf('/storage/');
    if (storageIdx !== -1) {
      return normalized.substring(storageIdx);
    }
    if (normalized.startsWith('http://') || normalized.startsWith('https://') || normalized.startsWith('blob:') || normalized.startsWith('data:')) {
      return normalized;
    }
    if (normalized.startsWith('/')) {
      return normalized;
    }
    return `/storage/${normalized.replace(/^\/+/, '')}`;
  }, [imageUrl]);

  // Reset error state when modal opens or URL changes
  useEffect(() => {
    if (isOpen) {
      setHasError(false);
      setDimensions(null);
    }
  }, [isOpen, resolvedUrl]);

  if (!resolvedUrl) return null;

  const isPdf = resolvedUrl.toLowerCase().split('?')[0].endsWith('.pdf');
  const isTinyImage = Boolean(dimensions && (dimensions.w <= 16 || dimensions.h <= 16));

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col overflow-y-auto p-4 bg-card text-card-foreground border border-border">
        <DialogHeader className="mb-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 pr-6 flex-wrap">
            <DialogTitle className="text-foreground">{title}</DialogTitle>
            {headerBadge}
          </div>
          <DialogDescription className="sr-only">Pratinjau dokumen</DialogDescription>
        </DialogHeader>
        
        <div className="flex-1 min-h-[220px] relative bg-muted/40 rounded-lg flex flex-col items-center justify-center p-3 border border-border">
          {isPdf ? (
            <iframe
              src={resolvedUrl}
              title={title}
              className="w-full h-[60vh] border-0"
              loading="lazy"
            />
          ) : hasError ? (
            <div className="flex flex-col items-center justify-center p-8 text-muted-foreground text-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mb-3 text-amber-500 opacity-80"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
              <p className="text-sm font-semibold text-foreground">Pratinjau gambar tidak dapat ditampilkan</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">Berkas pada server mungkin rusak atau formatnya tidak didukung oleh peramban.</p>
              <div className="mt-4 flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setHasError(false)} className="text-xs">
                  Coba Muat Ulang
                </Button>
                <Button size="sm" onClick={() => window.open(resolvedUrl, '_blank')} className="text-xs">
                  Buka Dokumen
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 w-full h-full">
              <img 
                src={resolvedUrl} 
                alt={title} 
                className={
                  isTinyImage
                    ? 'w-44 h-44 object-fill rounded-lg border border-border shadow-xs'
                    : `w-auto max-w-full ${footerExtra ? 'max-h-[44vh]' : 'max-h-[60vh]'} object-contain rounded-lg`
                }
                onLoad={(e) => {
                  setDimensions({
                    w: e.currentTarget.naturalWidth,
                    h: e.currentTarget.naturalHeight,
                  });
                }}
                onError={() => setHasError(true)}
              />
              {isTinyImage && dimensions && (
                <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full">
                  Catatan: Gambar asli di server hanya berukuran {dimensions.w}&times;{dimensions.h} piksel (foto sampel uji).
                </p>
              )}
            </div>
          )}
        </div>
        
        {footerExtra && (
          <div className="mt-3 pt-3 border-t border-border flex-shrink-0">
            {footerExtra}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 mt-3 flex-shrink-0">
          <Button variant="outline" onClick={() => window.open(resolvedUrl, '_blank')}>
            <ExternalLink className="w-4 h-4 mr-2" /> Buka di Tab Baru
          </Button>
          <a href={resolvedUrl} download target="_blank" rel="noopener noreferrer">
            <Button>
              <Download className="w-4 h-4 mr-2" /> Unduh Berkas
            </Button>
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
};

