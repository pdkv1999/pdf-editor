'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  FileText, Upload, Plus, Trash2, Clock, Users,
  MoreVertical, Search, LogOut, Sparkles, Zap, Shield,
  Settings, Moon, Sun
} from 'lucide-react';
import { DropZone } from '@/components/upload/DropZone';
import { api } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';
import { useEditorStore } from '@/store/editor-store';
import { formatBytes, formatDate, getInitials } from '@/lib/utils';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function HomePage() {
  const router = useRouter();
  const { user, isAuthenticated, clearAuth } = useAuthStore();
  const { darkMode, toggleDarkMode } = useEditorStore();
  const [showUpload, setShowUpload] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isAuthenticated) router.push('/login');
  }, [isAuthenticated]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      const res = await api.documents.list({ page: 1, limit: 50 });
      return res.data.data;
    },
    enabled: isAuthenticated,
  });

  const documents = data?.items || [];
  const filtered = documents.filter((d: { name: string }) =>
    d.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await api.documents.delete(id);
      toast.success('Document deleted');
      refetch();
    } catch {
      toast.error('Failed to delete');
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className={cn('min-h-screen bg-slate-50', darkMode && 'dark')}>
      <div className="bg-white dark:bg-slate-900 border-b">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2 mr-4">
            <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
              <span className="text-white text-sm font-bold">P</span>
            </div>
            <span className="font-bold text-slate-800 dark:text-white">PDFEditor</span>
          </div>

          {/* Search */}
          <div className="flex-1 relative max-w-80">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="input pl-9 text-sm"
            />
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            <button onClick={toggleDarkMode} className="tool-btn p-2">
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              onClick={() => setShowUpload(true)}
              className="btn-primary text-sm gap-1.5"
            >
              <Plus size={16} />
              New Document
            </button>
            <button
              onClick={() => { clearAuth(); router.push('/login'); }}
              className="tool-btn p-2"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
            <div className="w-8 h-8 bg-brand-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
              {user ? getInitials(user.name) : '?'}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Hero (only when empty) */}
        {!isLoading && documents.length === 0 && !showUpload && (
          <div className="text-center py-16 space-y-6">
            <div className="inline-flex items-center gap-2 bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 text-sm px-4 py-1.5 rounded-full">
              <Sparkles size={14} />
              Native PDF editing — no Word conversion
            </div>
            <h1 className="text-4xl font-bold text-slate-900 dark:text-white">
              Edit PDFs directly.<br />
              <span className="text-brand-600">No format conversion.</span>
            </h1>
            <p className="text-lg text-slate-500 max-w-xl mx-auto">
              Annotate, comment, draw, and collaborate on PDFs while preserving every pixel of the original layout.
            </p>
            <div className="flex items-center justify-center gap-4">
              <button onClick={() => setShowUpload(true)} className="btn-primary px-6 py-2.5 text-base">
                <Upload size={18} />
                Upload PDF
              </button>
            </div>
            <div className="grid grid-cols-3 gap-6 max-w-2xl mx-auto pt-6">
              {[
                { icon: <Zap size={20} />, title: 'Instant editing', desc: 'Click any element to start editing' },
                { icon: <Users size={20} />, title: 'Collaborate live', desc: 'Multiple users, real-time cursors' },
                { icon: <Shield size={20} />, title: 'Fidelity preserved', desc: 'Original layout stays intact' },
              ].map((f) => (
                <div key={f.title} className="card p-4 text-center">
                  <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/30 rounded-xl flex items-center justify-center text-brand-600 mx-auto mb-2">
                    {f.icon}
                  </div>
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload modal */}
        {showUpload && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-scale-in">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Upload PDF</h2>
                <button onClick={() => setShowUpload(false)} className="tool-btn p-1.5">✕</button>
              </div>
              <DropZone onUploadComplete={() => { refetch(); }} />
            </div>
          </div>
        )}

        {/* Documents grid */}
        {(documents.length > 0 || isLoading) && (
          <>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold dark:text-white">
                {search ? `Results for "${search}"` : 'My Documents'}
                <span className="ml-2 text-sm text-slate-400 font-normal">
                  {filtered.length} document{filtered.length !== 1 ? 's' : ''}
                </span>
              </h2>
              <button onClick={() => setShowUpload(true)} className="btn-primary text-sm">
                <Plus size={15} />
                Upload
              </button>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="card p-4 animate-pulse">
                    <div className="aspect-[3/4] bg-slate-100 rounded mb-3" />
                    <div className="h-4 bg-slate-100 rounded w-3/4 mb-2" />
                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12">
                <FileText size={40} className="text-slate-300 mx-auto mb-2" />
                <p className="text-slate-500">No documents found</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filtered.map((doc: {
                  id: string; name: string; thumbnailUrl?: string; status: string;
                  pageCount: number; size: number; updatedAt: string;
                  collaborators?: unknown[]
                }) => (
                  <div
                    key={doc.id}
                    className="card group cursor-pointer hover:shadow-md transition-all duration-200 overflow-hidden"
                    onClick={() => router.push(`/editor/${doc.id}`)}
                  >
                    {/* Thumbnail */}
                    <div className="aspect-[3/4] bg-slate-100 dark:bg-slate-700 relative overflow-hidden">
                      {doc.thumbnailUrl ? (
                        <img
                          src={`${process.env.NEXT_PUBLIC_API_URL}${doc.thumbnailUrl}`}
                          alt={doc.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex items-center justify-center h-full">
                          <FileText size={40} className="text-slate-300" />
                        </div>
                      )}

                      {doc.status === 'processing' && (
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                          <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        </div>
                      )}

                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-brand-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />

                      {/* Actions */}
                      <div
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleDelete(doc.id, doc.name)}
                          className="w-7 h-7 bg-white dark:bg-slate-800 rounded-lg shadow flex items-center justify-center text-red-500 hover:bg-red-50"
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="p-3">
                      <p className="text-sm font-medium truncate dark:text-white">{doc.name}</p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                        <Clock size={11} />
                        <span>{formatDate(doc.updatedAt)}</span>
                        <span>·</span>
                        <span>{doc.pageCount}p</span>
                        <span>·</span>
                        <span>{formatBytes(doc.size)}</span>
                      </div>
                      {(doc.collaborators?.length ?? 0) > 0 && (
                        <div className="flex items-center gap-1 mt-1.5 text-xs text-slate-400">
                          <Users size={11} />
                          <span>{doc.collaborators!.length} collaborator{doc.collaborators!.length !== 1 ? 's' : ''}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
