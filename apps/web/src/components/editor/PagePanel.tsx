'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, RotateCw, Copy, ChevronLeft } from 'lucide-react';
import { useEditorStore } from '@/store/editor-store';
import { generatePageThumbnail, loadPDF } from '@/lib/pdf-renderer';
import { cn } from '@/lib/utils';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface PagePanelProps {
  pdfUrl: string;
  onPageSelect: (index: number) => void;
  onPageRotate?: (index: number) => void;
  onPageDelete?: (index: number) => void;
  onPageDuplicate?: (index: number) => void;
  onPageAdd?: (afterIndex: number) => void;
  onReorder?: (from: number, to: number) => void;
}

export function PagePanel({
  pdfUrl, onPageSelect, onPageRotate, onPageDelete, onPageDuplicate, onPageAdd, onReorder,
}: PagePanelProps) {
  const { currentPage, pageCount, zoom } = useEditorStore();
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [dragItem, setDragItem] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; pageIndex: number } | null>(null);

  useEffect(() => {
    if (!pdfUrl) return;
    let cancelled = false;

    setLoading(true);
    loadPDF(pdfUrl).then(async (doc) => {
      const thumbs: string[] = [];
      for (let i = 0; i < doc.numPages; i++) {
        if (cancelled) return;
        const thumb = await generatePageThumbnail(doc, i, 140);
        thumbs.push(thumb);
      }
      if (!cancelled) {
        setThumbnails(thumbs);
        setLoading(false);
      }
    }).catch(() => setLoading(false));

    return () => { cancelled = true; };
  }, [pdfUrl, pageCount]);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDragItem(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: React.DragEvent, toIndex: number) => {
    e.preventDefault();
    if (dragItem !== null && dragItem !== toIndex) {
      onReorder?.(dragItem, toIndex);
    }
    setDragOver(null);
    setDragItem(null);
  };

  return (
    <div className="panel w-48 flex-shrink-0 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 border-b flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
          Pages ({pageCount})
        </span>
      </div>

      {/* Thumbnails */}
      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-2">
        {loading ? (
          Array.from({ length: Math.min(pageCount || 3, 5) }).map((_, i) => (
            <div key={i} className="w-full aspect-[3/4] bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
          ))
        ) : (
          thumbnails.map((thumb, i) => (
            <div
              key={i}
              draggable
              onDragStart={(e) => handleDragStart(e, i)}
              onDragOver={(e) => { e.preventDefault(); setDragOver(i); }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => handleDrop(e, i)}
              onClick={() => onPageSelect(i)}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({ x: e.clientX, y: e.clientY, pageIndex: i });
              }}
              className={cn(
                'relative cursor-pointer rounded border-2 transition-all duration-100 group',
                currentPage === i
                  ? 'border-brand-500 shadow-md shadow-brand-500/20'
                  : 'border-transparent hover:border-slate-300 dark:hover:border-slate-600',
                dragOver === i && 'border-brand-400 scale-105'
              )}
            >
              <img
                src={thumb}
                alt={`Page ${i + 1}`}
                className="w-full rounded-sm object-contain bg-white"
              />
              <span className="absolute bottom-1 right-1 text-xs text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-900/80 px-1 rounded">
                {i + 1}
              </span>

              {/* Quick actions on hover */}
              <div className="absolute top-1 right-1 hidden group-hover:flex flex-col gap-0.5">
                <button
                  onClick={(e) => { e.stopPropagation(); onPageRotate?.(i); }}
                  className="p-0.5 bg-white dark:bg-slate-800 rounded shadow text-slate-600 hover:text-brand-500"
                  title="Rotate"
                >
                  <RotateCw size={10} />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onPageDuplicate?.(i); }}
                  className="p-0.5 bg-white dark:bg-slate-800 rounded shadow text-slate-600 hover:text-brand-500"
                  title="Duplicate"
                >
                  <Copy size={10} />
                </button>
                {pageCount > 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onPageDelete?.(i); }}
                    className="p-0.5 bg-white dark:bg-slate-800 rounded shadow text-slate-600 hover:text-red-500"
                    title="Delete"
                  >
                    <Trash2 size={10} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}

        {/* Add page button */}
        <button
          onClick={() => onPageAdd?.(pageCount - 1)}
          className="w-full py-2 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded text-slate-400 hover:border-brand-400 hover:text-brand-500 transition-colors text-xs flex items-center justify-center gap-1"
        >
          <Plus size={14} />
          Add page
        </button>
      </div>

      {/* Context menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setContextMenu(null)} />
          <div
            className="fixed z-50 bg-white dark:bg-slate-800 border rounded-lg shadow-xl py-1 min-w-40"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            {[
              { label: 'Rotate 90°', icon: <RotateCw size={14} />, action: () => onPageRotate?.(contextMenu.pageIndex) },
              { label: 'Duplicate', icon: <Copy size={14} />, action: () => onPageDuplicate?.(contextMenu.pageIndex) },
              { label: 'Add after', icon: <Plus size={14} />, action: () => onPageAdd?.(contextMenu.pageIndex) },
              ...(pageCount > 1 ? [{ label: 'Delete', icon: <Trash2 size={14} />, action: () => onPageDelete?.(contextMenu.pageIndex), danger: true }] : []),
            ].map((item, i) => (
              <button
                key={i}
                onClick={() => { item.action(); setContextMenu(null); }}
                className={cn(
                  'w-full px-3 py-1.5 text-left text-sm flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-700',
                  (item as { danger?: boolean }).danger && 'text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20'
                )}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
