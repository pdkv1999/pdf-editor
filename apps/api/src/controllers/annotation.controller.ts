import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';

const annotationSchema = z.object({
  pageIndex: z.number().int().min(0),
  type: z.enum([
    'highlight', 'underline', 'strikethrough', 'comment', 'sticky_note',
    'text', 'image', 'rectangle', 'circle', 'arrow', 'line', 'freehand', 'signature',
  ]),
  positionX: z.number(),
  positionY: z.number(),
  width: z.number().min(0),
  height: z.number().min(0),
  content: z.string().optional(),
  style: z.record(z.unknown()).optional(),
  imageUrl: z.string().url().optional(),
  fabricData: z.record(z.unknown()).optional(),
});

export async function listAnnotations(req: AuthRequest, res: Response) {
  const pageIndex = req.query.page !== undefined ? parseInt(req.query.page as string, 10) : undefined;

  const annotations = await prisma.annotation.findMany({
    where: {
      documentId: req.params.id,
      ...(pageIndex !== undefined && { pageIndex }),
    },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
      replies: {
        include: { author: { select: { id: true, name: true, email: true, avatar: true } } },
        orderBy: { createdAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ success: true, data: annotations });
}

export async function createAnnotation(req: AuthRequest, res: Response) {
  const data = annotationSchema.parse(req.body);

  const annotation = await prisma.annotation.create({
    data: {
      ...data,
      documentId: req.params.id,
      authorId: req.userId!,
      style: data.style as Parameters<typeof prisma.annotation.create>[0]['data']['style'],
      fabricData: data.fabricData as Parameters<typeof prisma.annotation.create>[0]['data']['fabricData'],
    },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
      replies: true,
    },
  });

  res.status(201).json({ success: true, data: annotation });
}

export async function updateAnnotation(req: AuthRequest, res: Response) {
  const annotation = await prisma.annotation.findUnique({
    where: { id: req.params.annotationId },
  });

  if (!annotation) {
    return res.status(404).json({ success: false, error: 'Annotation not found' });
  }

  if (annotation.authorId !== req.userId) {
    return res.status(403).json({ success: false, error: 'Cannot edit another user\'s annotation' });
  }

  const updated = await prisma.annotation.update({
    where: { id: req.params.annotationId },
    data: {
      content: req.body.content,
      positionX: req.body.positionX,
      positionY: req.body.positionY,
      width: req.body.width,
      height: req.body.height,
      style: req.body.style,
      fabricData: req.body.fabricData,
      resolved: req.body.resolved,
    },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
      replies: {
        include: { author: { select: { id: true, name: true, email: true, avatar: true } } },
      },
    },
  });

  res.json({ success: true, data: updated });
}

export async function deleteAnnotation(req: AuthRequest, res: Response) {
  const annotation = await prisma.annotation.findUnique({
    where: { id: req.params.annotationId },
  });

  if (!annotation) {
    return res.status(404).json({ success: false, error: 'Annotation not found' });
  }

  if (annotation.authorId !== req.userId) {
    return res.status(403).json({ success: false, error: 'Cannot delete another user\'s annotation' });
  }

  await prisma.annotation.delete({ where: { id: req.params.annotationId } });

  res.json({ success: true, message: 'Annotation deleted' });
}

export async function addReply(req: AuthRequest, res: Response) {
  const { content } = z.object({ content: z.string().min(1) }).parse(req.body);

  const reply = await prisma.annotationReply.create({
    data: {
      annotationId: req.params.annotationId,
      content,
      authorId: req.userId!,
    },
    include: {
      author: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });

  res.status(201).json({ success: true, data: reply });
}

export async function batchUpdateAnnotations(req: AuthRequest, res: Response) {
  const { operations } = z
    .object({
      operations: z.array(
        z.discriminatedUnion('op', [
          z.object({
            op: z.literal('create'),
            data: annotationSchema,
          }),
          z.object({
            op: z.literal('update'),
            id: z.string(),
            data: annotationSchema.partial(),
          }),
          z.object({
            op: z.literal('delete'),
            id: z.string(),
          }),
        ])
      ),
    })
    .parse(req.body);

  const results = await prisma.$transaction(
    operations.map((op) => {
      if (op.op === 'create') {
        return prisma.annotation.create({
          data: {
            ...op.data,
            documentId: req.params.id,
            authorId: req.userId!,
            style: op.data.style as Parameters<typeof prisma.annotation.create>[0]['data']['style'],
            fabricData: op.data.fabricData as Parameters<typeof prisma.annotation.create>[0]['data']['fabricData'],
          },
        });
      } else if (op.op === 'update') {
        return prisma.annotation.update({
          where: { id: op.id },
          data: {
            content: op.data.content,
            positionX: op.data.positionX,
            positionY: op.data.positionY,
            width: op.data.width,
            height: op.data.height,
            style: op.data.style as Parameters<typeof prisma.annotation.update>[0]['data']['style'],
            fabricData: op.data.fabricData as Parameters<typeof prisma.annotation.update>[0]['data']['fabricData'],
          },
        });
      } else {
        return prisma.annotation.delete({ where: { id: op.id } });
      }
    })
  );

  res.json({ success: true, data: results });
}
