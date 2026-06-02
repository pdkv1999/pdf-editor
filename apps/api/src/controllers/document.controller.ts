import { Response } from 'express';
import path from 'path';
import fs from 'fs/promises';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { processPDF } from '../services/pdf.service';
import { AuthRequest } from '../middleware/auth.middleware';

export async function uploadDocument(req: AuthRequest, res: Response) {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No file provided' });
  }

  const document = await prisma.document.create({
    data: {
      name: path.basename(req.file.originalname, '.pdf'),
      originalName: req.file.originalname,
      filePath: req.file.path,
      size: req.file.size,
      status: 'processing',
      ownerId: req.userId!,
    },
  });

  // Process PDF asynchronously
  processPDF(req.file.path, document.id)
    .then(async ({ pageCount, thumbnailPath }) => {
      await prisma.document.update({
        where: { id: document.id },
        data: {
          pageCount,
          thumbnailUrl: `/api/files/thumbnails/${path.basename(thumbnailPath)}`,
          status: 'ready',
        },
      });
    })
    .catch(async (err) => {
      console.error('PDF processing failed:', err);
      await prisma.document.update({
        where: { id: document.id },
        data: { status: 'error' },
      });
    });

  res.status(201).json({ success: true, data: document });
}

export async function listDocuments(req: AuthRequest, res: Response) {
  const page = parseInt((req.query.page as string) || '1', 10);
  const limit = Math.min(parseInt((req.query.limit as string) || '20', 10), 100);
  const skip = (page - 1) * limit;

  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where: {
        OR: [
          { ownerId: req.userId },
          { collaborators: { some: { userId: req.userId } } },
        ],
      },
      include: {
        owner: { select: { id: true, name: true, email: true, avatar: true } },
        collaborators: {
          include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.document.count({
      where: {
        OR: [
          { ownerId: req.userId },
          { collaborators: { some: { userId: req.userId } } },
        ],
      },
    }),
  ]);

  res.json({
    success: true,
    data: { items: documents, total, page, limit, totalPages: Math.ceil(total / limit) },
  });
}

export async function getDocument(req: AuthRequest, res: Response) {
  const document = await prisma.document.findUnique({
    where: { id: req.params.id },
    include: {
      owner: { select: { id: true, name: true, email: true, avatar: true } },
      collaborators: {
        include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
      },
      versions: { orderBy: { version: 'desc' }, take: 10 },
    },
  });

  if (!document) {
    return res.status(404).json({ success: false, error: 'Document not found' });
  }

  res.json({ success: true, data: document });
}

export async function deleteDocument(req: AuthRequest, res: Response) {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });

  if (!document) {
    return res.status(404).json({ success: false, error: 'Document not found' });
  }

  if (document.ownerId !== req.userId) {
    return res.status(403).json({ success: false, error: 'Only the owner can delete this document' });
  }

  // Delete file from storage
  await fs.unlink(document.filePath).catch(() => {});

  await prisma.document.delete({ where: { id: req.params.id } });

  res.json({ success: true, message: 'Document deleted' });
}

export async function renameDocument(req: AuthRequest, res: Response) {
  const { name } = z.object({ name: z.string().min(1).max(255) }).parse(req.body);

  const document = await prisma.document.update({
    where: { id: req.params.id },
    data: { name },
  });

  res.json({ success: true, data: document });
}

export async function serveDocument(req: AuthRequest, res: Response) {
  const document = await prisma.document.findUnique({ where: { id: req.params.id } });

  if (!document) {
    return res.status(404).json({ success: false, error: 'Document not found' });
  }

  try {
    await fs.access(document.filePath);
  } catch {
    return res.status(404).json({ success: false, error: 'File not found on disk' });
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${document.originalName}"`);
  res.sendFile(path.resolve(document.filePath));
}

export async function addCollaborator(req: AuthRequest, res: Response) {
  const schema = z.object({
    email: z.string().email(),
    role: z.enum(['viewer', 'commenter', 'editor']),
  });

  const { email, role } = schema.parse(req.body);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }

  const collaborator = await prisma.documentCollaborator.upsert({
    where: { documentId_userId: { documentId: req.params.id, userId: user.id } },
    create: { documentId: req.params.id, userId: user.id, role },
    update: { role },
    include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
  });

  res.json({ success: true, data: collaborator });
}

export async function removeCollaborator(req: AuthRequest, res: Response) {
  await prisma.documentCollaborator.delete({
    where: {
      documentId_userId: { documentId: req.params.id, userId: req.params.userId },
    },
  });

  res.json({ success: true, message: 'Collaborator removed' });
}
