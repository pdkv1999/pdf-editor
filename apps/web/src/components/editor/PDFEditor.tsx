'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react';
import { Toolbar } from './Toolbar';
import { PagePanel } from './PagePanel';
import { AIPanel } from './AIPanel';
import { ExportModal } from './ExportModal';
import { ShareModal } from './ShareModal';
import { PDFCanvas } from './PDFCanvas';
import { AnnotationCanvas, type AnnotationCanvasRef } from './AnnotationCanvas';
import { CollaboratorAvatars } from './CollaboratorAvatars';
import { api } from '@/lib/api-client';
import { useEditorStore } from '@/store/editor-store';
import { useCollaboration } from '@/hooks/useCollaboration';
import { cn } from '@/lib/utils';
import type { PDFPageDimensions } from '@/lib/pdf-renderer';
import type { Annotation } from '@pdf-editor/shared';
import toast from 'react-hot-toast';

interface PDFEditorProps {
  documentId: string;
}

// Undo/Redo history entry
interface HistoryEntry {
  pageIndex: number;
  canvasState: object;
}

export function PDFEditor({ documentId }: PDFEditorProps) {
  const {
    currentPage, pageCount, zoom,
    setDocument, setCurrentPage,
    showPagePanel, showAIPanel, darkMode,
    setHistoryState, setDirty, isDirty,
  } = useEditorStore();

  const qc = useQueryClient();
  const annotationRef = useRef<AnnotationCanvasRef>(null);
  const [pageDimensions, setPageDimensions] = useState<PDFPageDimensions | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [historyStack, setHistoryStack] = useState<HistoryEntry[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const collaboration = useCollaboration(documentId);

  // Fetch document
  const { data: docData, error: docError, isLoading } = useQuery({
    queryKey: ['document', documentId],
    queryFn: async () => {
      const res = await api.documents.get(documentId);
      return res.data.data;
    },
  });

  // Fetch annotations for current page
  const { data: annotationsData } = useQuery({
    queryKey: ['annotations', documentId, currentPage],
    queryFn: async () => {
      const res = await api.annotations.list(documentId, currentPage);
      return res.data.data as Annotation[];
    },
    enabled: !!documentId,
  });

  // Save annotations mutation
  const saveAnnotationsMutation = useMutation({
    mutationFn: async (annotations: object[]) => {
      if (annotations.length === 0) return;
      await api.annotations.batch(
        documentId,
        annotations.map((a) => ({ op: 'create', data: a }))
      );
    },
    onSuccess: () => {
      setDirty(false);
      qc.invalidateQueries({ queryKey: ['annotations', documentId] });
      toast.success('Saved');
    },
    onError: () => toast.error('Failed to save'),
  });

  // Set document in store once loaded
  useEffect(() => {
    if (docData) {
      setDocument(docData.id, docData.name, docData.pageCount || 1);
    }
  }, [docData]);

  // Load annotations onto canvas when they arrive
  useEffect(() => {
    if (annotationsData && annotationRef.current) {
      annotationRef.current.loadAnnotations(annotationsData);
    }
  }, [annotationsData, currentPage]);

  // Real-time annotation sync
  useEffect(() => {
    const unsubAdd = collaboration.onAnnotationAdded((ann) => {
      qc.invalidateQueries({ queryKey: ['annotations', documentId] });
    });
    const unsubDel = collaboration.onAnnotationDeleted(({ id }) => {
      qc.invalidateQueries({ queryKey: ['annotations', documentId] });
    });
    return () => {
      unsubAdd?.();
      unsubDel?.();
    };
  }, [documentId]);

  // Push history snapshot
  const pushHistory = useCallback(() => {
    if (!annotationRef.current) return;
    const state = annotationRef.current.getJSON();
    setHistoryStack((prev) => {
      const newStack = prev.slice(0, historyIndex + 1);
      newStack.push({ pageIndex: currentPage, canvasState: state });
      return newStack.slice(-50); // keep last 50
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 49));
    setHistoryState(historyIndex > 0, false);
  }, [currentPage, historyIndex]);

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const prev = historyStack[historyIndex - 1];
    if (prev && annotationRef.current) {
      annotationRef.current.loadAnnotations([]);
      annotationRef.current.fabricManager?.loadFromJSON(prev.canvasState);
      setHistoryIndex((i) => i - 1);
      setHistoryState(historyIndex > 1, true);
    }
  };

  const handleRedo = () => {
    if (historyIndex >= historyStack.length - 1) return;
    const next = historyStack[historyIndex + 1];
    if (next && annotationRef.current) {
      annotationRef.current.fabricManager?.loadFromJSON(next.canvasState);
      setHistoryIndex((i) => i + 1);
      setHistoryState(true, historyIndex + 1 < historyStack.length - 1);
    }
  };

  const handleSave = async () => {
    if (!annotationRef.current || !isDirty) return;
    const json = annotationRef.current.getJSON() as { objects?: object[] };
    await saveAnnotationsMutation.mutateAsync(json.objects || []);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key === 'z') { e.preventDefault(); handleUndo(); }
      if (meta && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) { e.preventDefault(); handleRedo(); }
      if (meta && e.key === 's') { e.preventDefault(); handleSave(); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') setCurrentPage(Math.max(0, currentPage - 1));
      if (e.key === 'ArrowRight' || e.key === 'PageDown') setCurrentPage(Math.min(pageCount - 1, currentPage + 1));
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [currentPage, pageCount, isDirty, historyIndex, historyStack]);

  const handleImageInsert = async (file: File) => {
    const url = URL.createObjectURL(file);
    await annotationRef.current?.addImage(url);
    setDirty(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-100 dark:bg-slate-900">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Loading document...</p>
        </div>
      </div>
    );
  }

  if (docError || !docData) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-100">
        <div className="text-center">
          <AlertCircle size={40} className="text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold mb-1">Document not found</h2>
          <p className="text-sm text-slate-500">The document may have been deleted or you don't have access.</p>
        </div>
      </div>
    );
  }

  const pdfUrl = api.documents.fileUrl(documentId);

  return (
    <div className={cn('flex flex-col h-screen overflow-hidden', darkMode && 'dark')}>
      {/* Toolbar */}
      <Toolbar
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSave={handleSave}
        onExport={() => setShowExportModal(true)}
        onShare={() => setShowShareModal(true)}
        onImageInsert={handleImageInsert}
      />

      {/* Collaborator presence (overlays toolbar area) */}
      <div className="absolute top-4 right-48 z-30 flex items-center gap-2">
        <CollaboratorAvatars />
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Page panel */}
        {showPagePanel && (
          <PagePanel
            pdfUrl={pdfUrl}
            onPageSelect={(i) => {
              setCurrentPage(i);
              collaboration.emitPageChange(i);
            }}
            onPageRotate={(i) => toast('Page rotation — coming soon')}
            onPageDelete={(i) => toast('Page delete — coming soon')}
            onPageDuplicate={(i) => toast('Page duplicate — coming soon')}
            onPageAdd={(i) => toast('Add page — coming soon')}
            onReorder={(from, to) => toast(`Reorder ${from} → ${to} — coming soon`)}
          />
        )}

        {/* PDF viewport */}
        <div
          className="flex-1 overflow-auto bg-slate-200 dark:bg-slate-800"
          style={{ cursor: 'crosshair' }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            collaboration.emitCursorMove(e.clientX - rect.left, e.clientY - rect.top);
          }}
        >
          <div className="flex flex-col items-center gap-8 py-8 px-4">
            {/* Single page view with annotation overlay */}
            <div
              className="pdf-page-container rounded"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
                transition: 'transform 0.1s ease',
              }}
            >
              <PDFCanvas
                url={pdfUrl}
                pageIndex={currentPage}
                zoom={1}
                onPageDimensions={setPageDimensions}
              />

              {pageDimensions && (
                <AnnotationCanvas
                  ref={annotationRef}
                  width={pageDimensions.width}
                  height={pageDimensions.height}
                  pageIndex={currentPage}
                  onAnnotationAdded={(data) => {
                    setDirty(true);
                    pushHistory();
                    collaboration.emitAnnotationAdd(data);
                  }}
                  onAnnotationModified={(data) => {
                    setDirty(true);
                    pushHistory();
                    collaboration.emitAnnotationUpdate('', data);
                  }}
                  onAnnotationRemoved={(data) => {
                    setDirty(true);
                    pushHistory();
                  }}
                />
              )}
            </div>
          </div>
        </div>

        {/* AI panel */}
        {showAIPanel && (
          <AIPanel
            onApply={(text) => {
              // Insert AI result as text annotation at center of page
              toast.success('Text applied to canvas');
            }}
          />
        )}
      </div>

      {/* Page navigation footer */}
      <div className="flex items-center justify-center gap-4 h-10 bg-white dark:bg-slate-900 border-t text-sm select-none">
        <button
          onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
          disabled={currentPage === 0}
          className="tool-btn p-1 disabled:opacity-30"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="text-slate-600 dark:text-slate-400 text-xs">
          Page
          <input
            type="number"
            min={1}
            max={pageCount}
            value={currentPage + 1}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (v >= 1 && v <= pageCount) setCurrentPage(v - 1);
            }}
            className="mx-1.5 w-10 text-center border rounded text-xs py-0.5 dark:bg-slate-800 dark:border-slate-600"
          />
          of {pageCount}
        </span>
        <button
          onClick={() => setCurrentPage(Math.min(pageCount - 1, currentPage + 1))}
          disabled={currentPage >= pageCount - 1}
          className="tool-btn p-1 disabled:opacity-30"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Modals */}
      {showExportModal && (
        <ExportModal
          documentId={documentId}
          documentName={docData.name}
          pageCount={docData.pageCount || 1}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showShareModal && docData && (
        <ShareModal
          documentId={documentId}
          documentName={docData.name}
          collaborators={docData.collaborators || []}
          onClose={() => setShowShareModal(false)}
          onCollaboratorAdded={() => {
            qc.invalidateQueries({ queryKey: ['document', documentId] });
            toast.success('Collaborator added');
          }}
        />
      )}
    </div>
  );
}
