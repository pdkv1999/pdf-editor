'use client';

import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X, Loader2, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api-client';
import { formatBytes } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

interface UploadItem {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  documentId?: string;
  error?: string;
}

interface DropZoneProps {
  onUploadComplete?: (documentId: string) => void;
}

export function DropZone({ onUploadComplete }: DropZoneProps) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const router = useRouter();

  const uploadFile = useCallback(async (item: UploadItem) => {
    setItems((prev) => prev.map((i) => i.file === item.file ? { ...i, status: 'uploading' } : i));

    try {
      const res = await api.documents.upload(item.file, (progress) => {
        setItems((prev) => prev.map((i) => i.file === item.file ? { ...i, progress } : i));
      });

      const docId = res.data.data.id;
      setItems((prev) =>
        prev.map((i) => i.file === item.file ? { ...i, status: 'done', progress: 100, documentId: docId } : i)
      );

      onUploadComplete?.(docId);
      setTimeout(() => router.push(`/editor/${docId}`), 500);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Upload failed';
      setItems((prev) =>
        prev.map((i) => i.file === item.file ? { ...i, status: 'error', error: msg } : i)
      );
      toast.error(msg);
    }
  }, []);

  const onDrop = useCallback((accepted: File[]) => {
    const newItems: UploadItem[] = accepted.map((f) => ({
      file: f, progress: 0, status: 'pending',
    }));
    setItems((prev) => [...prev, ...newItems]);
    newItems.forEach(uploadFile);
  }, [uploadFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxSize: 100 * 1024 * 1024,
    onDropRejected: (files) => {
      files.forEach(({ errors }) => toast.error(errors[0]?.message || 'File rejected'));
    },
  });

  const removeItem = (file: File) => {
    setItems((prev) => prev.filter((i) => i.file !== file));
  };

  return (
    <div className="w-full space-y-4">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200',
          isDragActive
            ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-600 hover:border-brand-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
        )}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-4">
          <div className={cn(
            'w-16 h-16 rounded-2xl flex items-center justify-center transition-colors',
            isDragActive ? 'bg-brand-100 dark:bg-brand-900/40' : 'bg-slate-100 dark:bg-slate-800'
          )}>
            <Upload size={28} className={cn(isDragActive ? 'text-brand-500' : 'text-slate-400')} />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-700 dark:text-slate-200">
              {isDragActive ? 'Drop your PDF here' : 'Upload PDF'}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Drag & drop or <span className="text-brand-500 hover:underline">browse</span>
            </p>
            <p className="text-xs text-slate-400 mt-2">PDF only · Max 100 MB</p>
          </div>
        </div>
      </div>

      {/* Upload queue */}
      {items.length > 0 && (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="card px-4 py-3 flex items-center gap-3">
              <div className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
                item.status === 'done' ? 'bg-green-100' : item.status === 'error' ? 'bg-red-100' : 'bg-blue-100'
              )}>
                {item.status === 'uploading' ? (
                  <Loader2 size={18} className="animate-spin text-blue-500" />
                ) : item.status === 'error' ? (
                  <AlertCircle size={18} className="text-red-500" />
                ) : (
                  <FileText size={18} className={item.status === 'done' ? 'text-green-500' : 'text-blue-500'} />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.file.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  {item.status === 'uploading' && (
                    <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-500 rounded-full transition-all duration-300"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}
                  <p className="text-xs text-slate-400 flex-shrink-0">
                    {item.status === 'done' ? 'Uploaded — opening...' :
                     item.status === 'error' ? item.error :
                     item.status === 'uploading' ? `${item.progress}%` :
                     formatBytes(item.file.size)}
                  </p>
                </div>
              </div>

              <button
                onClick={() => removeItem(item.file)}
                className="p-1 text-slate-400 hover:text-slate-600 flex-shrink-0"
                disabled={item.status === 'uploading'}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
