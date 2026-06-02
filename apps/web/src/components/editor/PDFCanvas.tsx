'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { loadPDF, renderPageToCanvas, type PDFPageDimensions } from '@/lib/pdf-renderer';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface PDFCanvasProps {
  url: string;
  pageIndex: number;
  zoom: number;
  password?: string;
  onLoad?: (doc: PDFDocumentProxy, dimensions: PDFPageDimensions) => void;
  onPageDimensions?: (dims: PDFPageDimensions) => void;
  className?: string;
}

const BASE_WIDTH = 800;

export function PDFCanvas({ url, pageIndex, zoom, password, onLoad, onPageDimensions, className }: PDFCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load PDF document
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadPDF(url, password)
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.name === 'PasswordException') {
          setError('password-required');
        } else {
          setError('Failed to load PDF');
        }
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [url, password]);

  // Render current page
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    let cancelled = false;
    setLoading(true);

    renderPageToCanvas(pdfDoc, pageIndex, canvasRef.current, BASE_WIDTH * zoom)
      .then((dims) => {
        if (cancelled) return;
        setLoading(false);
        onPageDimensions?.(dims);
        if (pageIndex === 0) onLoad?.(pdfDoc, dims);
      })
      .catch(() => {
        if (!cancelled) setError('Failed to render page');
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [pdfDoc, pageIndex, zoom]);

  if (error === 'password-required') {
    return (
      <div className="flex items-center justify-center w-full h-64 bg-slate-100 dark:bg-slate-800 rounded-lg border-2 border-dashed border-slate-300">
        <div className="text-center">
          <div className="text-2xl mb-2">🔒</div>
          <p className="text-sm text-slate-600 dark:text-slate-400">Password protected PDF</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center w-full h-64 bg-red-50 dark:bg-red-900/20 rounded-lg">
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      </div>
    );
  }

  return (
    <div className={`relative ${className || ''}`}>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 z-10 rounded">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-slate-500">Rendering...</span>
          </div>
        </div>
      )}
      <canvas ref={canvasRef} className="block" style={{ display: loading ? 'none' : 'block' }} />
    </div>
  );
}
