import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { config } from '../config';

export interface PageInfo {
  pageCount: number;
  thumbnailPath: string;
}

export async function processPDF(filePath: string, documentId: string): Promise<PageInfo> {
  const pdfBytes = await fs.readFile(filePath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const pageCount = pdfDoc.getPageCount();

  const thumbnailDir = path.join(config.storage.uploadDir, 'thumbnails');
  await fs.mkdir(thumbnailDir, { recursive: true });

  const thumbnailPath = path.join(thumbnailDir, `${documentId}-thumb.png`);

  // Generate a simple placeholder thumbnail (real rendering requires a headless browser or server-side PDF renderer)
  await generatePlaceholderThumbnail(thumbnailPath, pageCount);

  return { pageCount, thumbnailPath };
}

async function generatePlaceholderThumbnail(outputPath: string, pageCount: number) {
  // Create a simple thumbnail using sharp
  const width = 200;
  const height = 280;

  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${width}" height="${height}" fill="#f8fafc" rx="4"/>
      <rect x="10" y="10" width="${width - 20}" height="${height - 20}" fill="white" rx="2" stroke="#e2e8f0" stroke-width="1"/>
      <rect x="20" y="30" width="120" height="8" rx="4" fill="#e2e8f0"/>
      <rect x="20" y="46" width="100" height="6" rx="3" fill="#f1f5f9"/>
      <rect x="20" y="60" width="140" height="6" rx="3" fill="#f1f5f9"/>
      <rect x="20" y="74" width="90" height="6" rx="3" fill="#f1f5f9"/>
      <rect x="20" y="96" width="140" height="6" rx="3" fill="#f1f5f9"/>
      <rect x="20" y="110" width="120" height="6" rx="3" fill="#f1f5f9"/>
      <text x="${width / 2}" y="${height - 20}" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#94a3b8">${pageCount} page${pageCount !== 1 ? 's' : ''}</text>
    </svg>
  `;

  await sharp(Buffer.from(svg)).png().toFile(outputPath);
}

export async function applyAnnotationsToPDF(
  documentPath: string,
  annotations: Array<{
    type: string;
    pageIndex: number;
    positionX: number;
    positionY: number;
    width: number;
    height: number;
    content?: string | null;
    style?: Record<string, unknown> | null;
  }>
): Promise<Buffer> {
  const pdfBytes = await fs.readFile(documentPath);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pages = pdfDoc.getPages();

  for (const ann of annotations) {
    const page = pages[ann.pageIndex];
    if (!page) continue;

    const { height: pageHeight } = page.getSize();

    // Convert from top-left origin (PDF.js) to bottom-left (pdf-lib)
    const y = pageHeight - ann.positionY - ann.height;

    switch (ann.type) {
      case 'text': {
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const style = ann.style as { fontSize?: number; color?: string } | null;
        const fontSize = style?.fontSize || 12;
        const colorHex = style?.color || '#000000';
        const color = hexToRgb(colorHex);

        page.drawText(ann.content || '', {
          x: ann.positionX,
          y: y + ann.height / 2,
          size: fontSize,
          font,
          color: rgb(color.r / 255, color.g / 255, color.b / 255),
        });
        break;
      }

      case 'rectangle': {
        const style = ann.style as { strokeColor?: string; fillColor?: string; strokeWidth?: number; opacity?: number } | null;
        const strokeColor = hexToRgb(style?.strokeColor || '#000000');
        const fillColor = style?.fillColor ? hexToRgb(style.fillColor) : null;

        page.drawRectangle({
          x: ann.positionX,
          y,
          width: ann.width,
          height: ann.height,
          borderColor: rgb(strokeColor.r / 255, strokeColor.g / 255, strokeColor.b / 255),
          borderWidth: style?.strokeWidth || 2,
          ...(fillColor && { color: rgb(fillColor.r / 255, fillColor.g / 255, fillColor.b / 255) }),
          opacity: style?.opacity || 1,
        });
        break;
      }

      case 'highlight': {
        page.drawRectangle({
          x: ann.positionX,
          y,
          width: ann.width,
          height: ann.height,
          color: rgb(1, 1, 0),
          opacity: 0.3,
        });
        break;
      }
    }
  }

  return Buffer.from(await pdfDoc.save());
}

export async function mergePDFs(filePaths: string[]): Promise<Buffer> {
  const merged = await PDFDocument.create();

  for (const filePath of filePaths) {
    const bytes = await fs.readFile(filePath);
    const doc = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }

  return Buffer.from(await merged.save());
}

export async function splitPDF(filePath: string, pageRanges: Array<[number, number]>): Promise<Buffer[]> {
  const bytes = await fs.readFile(filePath);
  const source = await PDFDocument.load(bytes);
  const results: Buffer[] = [];

  for (const [start, end] of pageRanges) {
    const doc = await PDFDocument.create();
    const indices = Array.from({ length: end - start + 1 }, (_, i) => start + i);
    const pages = await doc.copyPages(source, indices);
    pages.forEach((p) => doc.addPage(p));
    results.push(Buffer.from(await doc.save()));
  }

  return results;
}

export async function rotatePDFPage(filePath: string, pageIndex: number, degrees: number): Promise<Buffer> {
  const bytes = await fs.readFile(filePath);
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageIndex);
  page.setRotation({ type: 'degrees', angle: degrees } as Parameters<typeof page.setRotation>[0]);
  return Buffer.from(await doc.save());
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : { r: 0, g: 0, b: 0 };
}
