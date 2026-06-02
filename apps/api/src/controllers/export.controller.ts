import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { applyAnnotationsToPDF, mergePDFs, splitPDF } from '../services/pdf.service';
import { AuthRequest } from '../middleware/auth.middleware';
import path from 'path';
import fs from 'fs/promises';
import { config } from '../config';

export async function exportPDF(req: AuthRequest, res: Response) {
  const { includeAnnotations = true } = z.object({
    includeAnnotations: z.boolean().optional(),
  }).parse(req.body);

  const document = await prisma.document.findUnique({
    where: { id: req.params.id },
    include: { annotations: true },
  });

  if (!document) {
    return res.status(404).json({ success: false, error: 'Document not found' });
  }

  let pdfBuffer: Buffer;

  if (includeAnnotations && document.annotations.length > 0) {
    const annotations = document.annotations.map((a) => ({
      type: a.type,
      pageIndex: a.pageIndex,
      positionX: a.positionX,
      positionY: a.positionY,
      width: a.width,
      height: a.height,
      content: a.content,
      style: a.style as Record<string, unknown> | null,
    }));
    pdfBuffer = await applyAnnotationsToPDF(document.filePath, annotations);
  } else {
    pdfBuffer = await fs.readFile(document.filePath);
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${document.originalName}"`);
  res.send(pdfBuffer);
}

export async function mergePDFDocuments(req: AuthRequest, res: Response) {
  const { documentIds } = z.object({
    documentIds: z.array(z.string()).min(2),
  }).parse(req.body);

  const documents = await prisma.document.findMany({
    where: {
      id: { in: documentIds },
      OR: [
        { ownerId: req.userId },
        { collaborators: { some: { userId: req.userId } } },
      ],
    },
  });

  if (documents.length !== documentIds.length) {
    return res.status(403).json({ success: false, error: 'Some documents not found or not accessible' });
  }

  // Maintain requested order
  const ordered = documentIds.map((id) => documents.find((d) => d.id === id)!);
  const pdfBuffer = await mergePDFs(ordered.map((d) => d.filePath));

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="merged.pdf"');
  res.send(pdfBuffer);
}

export async function splitPDFDocument(req: AuthRequest, res: Response) {
  const { pageRanges } = z.object({
    pageRanges: z.array(z.tuple([z.number().int().min(0), z.number().int().min(0)])).min(1),
  }).parse(req.body);

  const document = await prisma.document.findUnique({ where: { id: req.params.id } });
  if (!document) {
    return res.status(404).json({ success: false, error: 'Document not found' });
  }

  const buffers = await splitPDF(document.filePath, pageRanges as Array<[number, number]>);

  // Return the split files info (save each and return download links)
  const splitDir = path.join(config.storage.uploadDir, 'splits');
  await fs.mkdir(splitDir, { recursive: true });

  const files = await Promise.all(
    buffers.map(async (buf, i) => {
      const filename = `split-${document.id}-part${i + 1}.pdf`;
      const filePath = path.join(splitDir, filename);
      await fs.writeFile(filePath, buf);
      return { part: i + 1, url: `/api/files/splits/${filename}` };
    })
  );

  res.json({ success: true, data: { files } });
}
