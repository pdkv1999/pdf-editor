import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../lib/prisma';

export interface AuthRequest extends Request {
  userId?: string;
  userEmail?: string;
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'No token provided' });
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, config.jwt.secret) as { userId: string; email: string };
    req.userId = payload.userId;
    req.userEmail = payload.email;
    next();
  } catch {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  }
}

export async function optionalAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.slice(7);

  try {
    const payload = jwt.verify(token, config.jwt.secret) as { userId: string; email: string };
    req.userId = payload.userId;
    req.userEmail = payload.email;
  } catch {
    // Invalid token — proceed unauthenticated
  }

  next();
}

export function requireDocumentAccess(
  minRole: 'viewer' | 'commenter' | 'editor' | 'owner' = 'viewer'
) {
  const roleOrder = { viewer: 0, commenter: 1, editor: 2, owner: 3 };

  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { id: documentId } = req.params;
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        collaborators: { where: { userId } },
      },
    });

    if (!document) {
      return res.status(404).json({ success: false, error: 'Document not found' });
    }

    const isOwner = document.ownerId === userId;
    if (isOwner) return next();

    const collaborator = document.collaborators[0];
    if (!collaborator) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    if (roleOrder[collaborator.role] < roleOrder[minRole]) {
      return res.status(403).json({ success: false, error: 'Insufficient permissions' });
    }

    next();
  };
}
