import { Server as SocketServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { hset, hdel } from '../lib/redis';

interface CollaborationUser {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  documentId: string;
  currentPage: number;
  cursor?: { x: number; y: number };
}

const PRESENCE_COLORS = [
  '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1',
];

const documentUsers = new Map<string, Map<string, CollaborationUser>>();

function getUserColor(documentId: string, userId: string): string {
  const existing = documentUsers.get(documentId)?.get(userId);
  if (existing) return existing.color;

  const users = documentUsers.get(documentId);
  const usedColors = users ? new Set([...users.values()].map((u) => u.color)) : new Set();
  return PRESENCE_COLORS.find((c) => !usedColors.has(c)) || PRESENCE_COLORS[0];
}

export function setupCollaborationSocket(io: SocketServer) {
  // JWT auth middleware for socket
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token as string;
    if (!token) return next(new Error('Authentication required'));

    try {
      const payload = jwt.verify(token, config.jwt.secret) as { userId: string };
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, name: true, avatar: true },
      });

      if (!user) return next(new Error('User not found'));
      (socket as Socket & { user: typeof user }).user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = (socket as Socket & { user: { id: string; name: string; avatar?: string | null } }).user;
    let currentDocumentId: string | null = null;

    socket.on('document:join', async ({ documentId }: { documentId: string }) => {
      // Verify access
      const document = await prisma.document.findFirst({
        where: {
          id: documentId,
          OR: [
            { ownerId: user.id },
            { collaborators: { some: { userId: user.id } } },
          ],
        },
      });

      if (!document) {
        socket.emit('error', { message: 'Document not found or access denied' });
        return;
      }

      // Leave previous document room
      if (currentDocumentId) {
        socket.leave(currentDocumentId);
        leaveDocument(currentDocumentId, user.id, socket.id);
      }

      currentDocumentId = documentId;
      socket.join(documentId);

      // Track presence
      if (!documentUsers.has(documentId)) {
        documentUsers.set(documentId, new Map());
      }

      const presence: CollaborationUser = {
        userId: user.id,
        userName: user.name,
        userAvatar: user.avatar || undefined,
        color: getUserColor(documentId, user.id),
        documentId,
        currentPage: 0,
      };

      documentUsers.get(documentId)!.set(user.id, presence);

      // Broadcast join event to others
      socket.to(documentId).emit('collaboration:user-joined', {
        userId: user.id,
        userName: user.name,
        color: presence.color,
      });

      // Send current presence list to the newly joined user
      const allPresence = [...(documentUsers.get(documentId)?.values() || [])];
      socket.emit('collaboration:presence-list', allPresence);

      // Cache presence in Redis for reconnection
      await hset(`presence:${documentId}`, user.id, JSON.stringify(presence));
    });

    socket.on('collaboration:cursor', ({ x, y }: { x: number; y: number }) => {
      if (!currentDocumentId) return;
      const presence = documentUsers.get(currentDocumentId)?.get(user.id);
      if (presence) {
        presence.cursor = { x, y };
        socket.to(currentDocumentId).emit('collaboration:cursor-move', {
          userId: user.id,
          cursor: { x, y },
          color: presence.color,
        });
      }
    });

    socket.on('collaboration:page-change', ({ pageIndex }: { pageIndex: number }) => {
      if (!currentDocumentId) return;
      const presence = documentUsers.get(currentDocumentId)?.get(user.id);
      if (presence) {
        presence.currentPage = pageIndex;
        socket.to(currentDocumentId).emit('collaboration:page-changed', {
          userId: user.id,
          pageIndex,
        });
      }
    });

    socket.on('annotation:add', (annotation) => {
      if (!currentDocumentId) return;
      socket.to(currentDocumentId).emit('annotation:added', annotation);
    });

    socket.on('annotation:update', (data: { id: string; changes: unknown }) => {
      if (!currentDocumentId) return;
      socket.to(currentDocumentId).emit('annotation:updated', data);
    });

    socket.on('annotation:delete', ({ id }: { id: string }) => {
      if (!currentDocumentId) return;
      socket.to(currentDocumentId).emit('annotation:deleted', { id });
    });

    socket.on('disconnect', () => {
      if (currentDocumentId) {
        leaveDocument(currentDocumentId, user.id, socket.id);
        socket.to(currentDocumentId).emit('collaboration:user-left', { userId: user.id });
      }
    });

    function leaveDocument(documentId: string, userId: string, _socketId: string) {
      documentUsers.get(documentId)?.delete(userId);
      if (documentUsers.get(documentId)?.size === 0) {
        documentUsers.delete(documentId);
      }
      hdel(`presence:${documentId}`, userId);
    }
  });
}
