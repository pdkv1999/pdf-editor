import * as pdfjsLib from 'pdfjs-dist';

// Use the local worker
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
}

export interface PDFPageDimensions {
  width: number;
  height: number;
  scale: number;
}

let pdfDocumentCache: Map<string, pdfjsLib.PDFDocumentProxy> = new Map();

export async function loadPDF(url: string, password?: string): Promise<pdfjsLib.PDFDocumentProxy> {
  if (pdfDocumentCache.has(url)) {
    return pdfDocumentCache.get(url)!;
  }

  const loadingTask = pdfjsLib.getDocument({
    url,
    password,
    cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
    cMapPacked: true,
  });

  const pdfDoc = await loadingTask.promise;
  pdfDocumentCache.set(url, pdfDoc);
  return pdfDoc;
}

export function clearPDFCache(url: string) {
  const doc = pdfDocumentCache.get(url);
  if (doc) {
    doc.destroy();
    pdfDocumentCache.delete(url);
  }
}

export async function renderPageToCanvas(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  desiredWidth: number
): Promise<PDFPageDimensions> {
  const page = await pdfDoc.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale: 1 });
  const scale = desiredWidth / viewport.width;
  const scaledViewport = page.getViewport({ scale });

  canvas.width = scaledViewport.width;
  canvas.height = scaledViewport.height;

  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport: scaledViewport }).promise;

  return {
    width: scaledViewport.width,
    height: scaledViewport.height,
    scale,
  };
}

export async function extractPageText(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageIndex: number
): Promise<Awaited<ReturnType<Awaited<ReturnType<typeof pdfDoc.getPage>>['getTextContent']>>> {
  const page = await pdfDoc.getPage(pageIndex + 1);
  return page.getTextContent();
}

export async function generatePageThumbnail(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageIndex: number,
  width = 150
): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderPageToCanvas(pdfDoc, pageIndex, canvas, width);
  return canvas.toDataURL('image/png', 0.7);
}
