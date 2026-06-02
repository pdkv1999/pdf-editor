'use client';

import { useState } from 'react';
import { Download, X, FileText, FileImage, Loader2 } from 'lucide-react';
import { api } from '@/lib/api-client';
import { downloadBlob } from '@/lib/utils';
import toast from 'react-hot-toast';

interface ExportModalProps {
  documentId: string;
  documentName: string;
  pageCount: number;
  onClose: () => void;
}

export function ExportModal({ documentId, documentName, pageCount, onClose }: ExportModalProps) {
  const [includeAnnotations, setIncludeAnnotations] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleExportPDF = async () => {
    setLoading(true);
    try {
      const res = await api.export.pdf(documentId, includeAnnotations);
      downloadBlob(res.data as Blob, `${documentName}.pdf`);
      toast.success('PDF exported!');
      onClose();
    } catch {
      toast.error('Export failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md animate-scale-in">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-base font-semibold">Export Document</h2>
          <button onClick={onClose} className="tool-btn p-1.5">
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
              Export <strong>{documentName}</strong> ({pageCount} pages)
            </p>

            <div className="grid grid-cols-2 gap-3">
              {/* PDF Export */}
              <button
                onClick={handleExportPDF}
                disabled={loading}
                className="flex flex-col items-center gap-2 p-4 border-2 rounded-xl hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20 transition-all disabled:opacity-50 group"
              >
                {loading ? (
                  <Loader2 size={28} className="animate-spin text-brand-500" />
                ) : (
                  <FileText size={28} className="text-red-500 group-hover:scale-110 transition-transform" />
                )}
                <span className="text-sm font-medium">PDF</span>
                <span className="text-xs text-slate-400">Native format</span>
              </button>

              {/* More formats (placeholders — extend via backend) */}
              {[
                { label: 'Word', ext: 'docx', icon: '📄', color: 'text-blue-500' },
                { label: 'HTML', ext: 'html', icon: '🌐', color: 'text-orange-500' },
                { label: 'Image', ext: 'png', icon: '🖼️', color: 'text-green-500' },
              ].map((fmt) => (
                <button
                  key={fmt.ext}
                  disabled
                  className="flex flex-col items-center gap-2 p-4 border-2 border-dashed rounded-xl opacity-40 cursor-not-allowed"
                  title="Coming soon"
                >
                  <span className="text-2xl">{fmt.icon}</span>
                  <span className="text-sm font-medium">{fmt.label}</span>
                  <span className="text-xs text-slate-400">Coming soon</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t">
            <input
              id="include-annotations"
              type="checkbox"
              checked={includeAnnotations}
              onChange={(e) => setIncludeAnnotations(e.target.checked)}
              className="rounded"
            />
            <label htmlFor="include-annotations" className="text-sm text-slate-600 dark:text-slate-400">
              Include annotations & comments
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
