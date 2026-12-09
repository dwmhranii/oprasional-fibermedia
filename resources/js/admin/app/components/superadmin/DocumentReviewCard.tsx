import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';
import { DocumentItem } from '../../types';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Check, X, Loader2, FileText, CheckCircle2, AlertCircle, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ImagePreviewModal } from '../ui/ImagePreviewModal';
import { compressImageFile } from '@shared/cameraHelper';

interface DocumentReviewCardProps {
  document: DocumentItem | any;
  docType?: 'ktp' | 'kk' | 'rumah' | 'lainnya';
  title: string;
  description: string;
  submissionId: string;
  disabled?: boolean;
}

export const DocumentReviewCard: React.FC<DocumentReviewCardProps> = ({ 
  document, 
  docType,
  title, 
  description, 
  submissionId,
  disabled 
}) => {
  const queryClient = useQueryClient();
  const [isReviewing, setIsReviewing] = useState(false);
  const [notes, setNotes] = useState(document?.review_notes || document?.notes || '');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!docType) {
        throw new Error('Tipe dokumen tidak dikenali.');
      }
      let fileToUpload: File = file;
      if (file.type.startsWith('image/') && file.size > 450 * 1024) {
        const compressed = await compressImageFile(file, true);
        let blobToSend = compressed.blob;
        if (blobToSend.size > 450 * 1024) {
          const bmp = await createImageBitmap(blobToSend);
          const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(bmp.width * scale));
          canvas.height = Math.max(1, Math.round(bmp.height * scale));
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
          bmp.close();
          blobToSend = await new Promise<Blob>((resolve) =>
            canvas.toBlob((b) => resolve(b || compressed.blob), 'image/jpeg', 0.65)
          );
        }
        fileToUpload = new File(
          [blobToSend],
          file.name.replace(/\.[^.]+$/, '') + '.jpg',
          { type: 'image/jpeg' }
        );
      }
      const formData = new FormData();
      formData.append('document_type', docType);
      formData.append('file', fileToUpload);
      return apiClient.upload<any>(`/submissions/${submissionId}/upload-document`, formData);
    },
    onSuccess: () => {
      toast.success(`Dokumen ${title} berhasil diunggah.`);
      queryClient.invalidateQueries({ queryKey: ['adminSubmissions', 'detail', submissionId] });
      queryClient.invalidateQueries({ queryKey: ['submission', submissionId] });
    },
    onError: (err: any) => {
      const message = err?.response?.data?.message || err?.message || `Gagal mengunggah ${title}.`;
      toast.error(message);
    },
  });

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    uploadMutation.mutate(file);
  };

  const mutation = useMutation({
    mutationFn: async ({ status, reviewNotes }: { status: 'approved' | 'rejected', reviewNotes: string }) => {
      const response = await apiClient.put<any>(`/documents/${document.id}/review`, {
        status,
        review_notes: reviewNotes
      });
      return response?.data ?? response;
    },
    onSuccess: () => {
      toast.success(`Dokumen ${title} berhasil ditinjau`);
      setIsReviewing(false);
      setIsPreviewOpen(false);
      queryClient.invalidateQueries({ queryKey: ['adminSubmissions', 'detail', submissionId] });
      queryClient.invalidateQueries({ queryKey: ['submission', submissionId] });
    },
    onError: (err: any) => {
      const message = err.response?.data?.message || err.message || 'Gagal meninjau dokumen';
      toast.error(message);
    }
  });

  if (!document || !document.url) {
    return (
      <div className="border border-border rounded-lg p-4 bg-muted/40 flex flex-col justify-between min-h-32">
        <div>
          <h4 className="font-semibold text-sm text-foreground">{title}</h4>
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        </div>
        <div className="flex items-center justify-between gap-2 pt-3">
          <p className="text-xs text-muted-foreground italic">Belum diunggah</p>
          {docType && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/jpg,application/pdf"
                className="hidden"
                onChange={handleFileSelected}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                disabled={disabled || uploadMutation.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                Unggah Berkas
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  const getStatusBadge = () => {
    switch (document.status) {
      case 'approved': return <Badge className="bg-green-100 text-green-700 border-green-200"><CheckCircle2 className="w-3 h-3 mr-1"/> Diterima</Badge>;
      case 'rejected': return <Badge className="bg-red-100 text-red-700 border-red-200"><AlertCircle className="w-3 h-3 mr-1"/> Ditolak</Badge>;
      default: return <Badge variant="outline" className="text-yellow-600 bg-yellow-50 border-yellow-200">Pending</Badge>;
    }
  };

  return (
    <div className={`border rounded-lg p-4 bg-white flex flex-col gap-3 transition-all ${document.status === 'rejected' ? 'border-red-300' : ''}`}>
      <div className="flex justify-between items-start">
        <div>
          <h4 className="font-semibold text-sm text-gray-900">{title}</h4>
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        </div>
        {getStatusBadge()}
      </div>

      <div className="flex flex-wrap gap-2 items-center justify-between">
        <button
          type="button"
          onClick={() => setIsPreviewOpen(true)}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center bg-indigo-50 px-2 py-1 rounded cursor-pointer"
        >
          <FileText className="w-3 h-3 mr-1" />
          Buka Dokumen &#x2197;
        </button>

        {docType && !disabled && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/jpg,application/pdf"
              className="hidden"
              onChange={handleFileSelected}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs gap-1"
              disabled={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadMutation.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Upload className="w-3 h-3" />
              )}
              Unggah Ulang
            </Button>
          </>
        )}
      </div>

      {(document.review_notes || document.notes) && !isReviewing && (
        <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded border mt-1">
          <strong>Catatan:</strong> {document.review_notes || document.notes}
        </div>
      )}

      {!isReviewing ? (
        <div className="pt-2 border-t mt-auto flex justify-end">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-xs h-7 px-2"
            disabled={disabled}
            onClick={() => setIsReviewing(true)}
          >
            Tinjau Dokumen
          </Button>
        </div>
      ) : (
        <div className="pt-2 border-t mt-auto space-y-2">
          <Textarea 
            placeholder="Catatan peninjauan (opsional, wajib jika ditolak)" 
            className="text-xs min-h-[60px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={mutation.isPending || disabled}
          />
          <div className="flex gap-2 justify-end">
            <Button 
              variant="outline" 
              size="sm" 
              className="text-xs h-7"
              onClick={() => setIsReviewing(false)}
              disabled={mutation.isPending}
            >
              Batal
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              className="text-xs h-7 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
              onClick={() => mutation.mutate({ status: 'rejected', reviewNotes: notes })}
              disabled={mutation.isPending || disabled || (notes.trim().length === 0)}
              title={notes.trim().length === 0 ? "Catatan wajib diisi untuk menolak dokumen" : ""}
            >
              {mutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3 mr-1" />}
              Tolak
            </Button>
            <Button 
              size="sm" 
              className="text-xs h-7 bg-green-600 hover:bg-green-700"
              onClick={() => mutation.mutate({ status: 'approved', reviewNotes: notes })}
              disabled={mutation.isPending || disabled}
            >
              {mutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3 mr-1" />}
              Terima
            </Button>
          </div>
        </div>
      )}

      <ImagePreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        imageUrl={document.url}
        title={`Pratinjau ${title}`}
        headerBadge={getStatusBadge()}
        footerExtra={
          <div className="space-y-2.5">
            <Textarea
              placeholder="Catatan peninjauan (opsional, wajib diisi jika menolak dokumen)"
              className="text-xs min-h-[56px]"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={mutation.isPending || disabled}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">
                {notes.trim().length === 0
                  ? 'Isi catatan bila ingin menolak dokumen.'
                  : 'Keputusan akan langsung tersimpan.'}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                  onClick={() => mutation.mutate({ status: 'rejected', reviewNotes: notes })}
                  disabled={mutation.isPending || disabled || notes.trim().length === 0}
                  title={notes.trim().length === 0 ? 'Catatan wajib diisi untuk menolak dokumen' : 'Tolak dokumen ini'}
                >
                  {mutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <X className="w-3.5 h-3.5 mr-1" />}
                  Tolak
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => mutation.mutate({ status: 'approved', reviewNotes: notes })}
                  disabled={mutation.isPending || disabled}
                >
                  {mutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
                  Terima
                </Button>
              </div>
            </div>
          </div>
        }
      />
    </div>
  );
};
