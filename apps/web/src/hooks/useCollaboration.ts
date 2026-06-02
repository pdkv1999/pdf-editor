'use client';

import { useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useEditorStore } from '@/store/editor-store';
import { useAuthStore } from '@/store/auth-store';
import type { CollaboratorPresence } from '@pdf-editor/shared';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:3001';

export function useCollaboration(documentId: string | null) {
  const socketRef = useRef<Socket | null>(null);
  const { accessToken } = useAuthStore();
  const {
    setCollaborators,
    updateCollaborator,
    removeCollaborator,
    setConnected,
  } = useEditorStore();

  useEffect(() => {
    if (!documentId || !accessToken) return;

    const socket = io(WS_URL, {
      auth: { token: accessToken },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('document:join', { documentId });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('collaboration:presence-list', (presence: CollaboratorPresence[]) => {
      setCollaborators(presence);
    });

    socket.on('collaboration:user-joined', (data: CollaboratorPresence) => {
      updateCollaborator(data);
    });

    socket.on('collaboration:user-left', ({ userId }: { userId: string }) => {
      removeCollaborator(userId);
    });

    socket.on('collaboration:cursor-move', (data: CollaboratorPresence) => {
      updateCollaborator(data);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
      setCollaborators([]);
    };
  }, [documentId, accessToken]);

  const emitCursorMove = useCallback((x: number, y: number) => {
    socketRef.current?.emit('collaboration:cursor', { x, y });
  }, []);

  const emitPageChange = useCallback((pageIndex: number) => {
    socketRef.current?.emit('collaboration:page-change', { pageIndex });
  }, []);

  const emitAnnotationAdd = useCallback((annotation: unknown) => {
    socketRef.current?.emit('annotation:add', annotation);
  }, []);

  const emitAnnotationUpdate = useCallback((id: string, changes: unknown) => {
    socketRef.current?.emit('annotation:update', { id, changes });
  }, []);

  const emitAnnotationDelete = useCallback((id: string) => {
    socketRef.current?.emit('annotation:delete', { id });
  }, []);

  const onAnnotationAdded = useCallback((handler: (a: unknown) => void) => {
    socketRef.current?.on('annotation:added', handler);
    return () => socketRef.current?.off('annotation:added', handler);
  }, []);

  const onAnnotationUpdated = useCallback((handler: (data: unknown) => void) => {
    socketRef.current?.on('annotation:updated', handler);
    return () => socketRef.current?.off('annotation:updated', handler);
  }, []);

  const onAnnotationDeleted = useCallback((handler: (data: { id: string }) => void) => {
    socketRef.current?.on('annotation:deleted', handler);
    return () => socketRef.current?.off('annotation:deleted', handler);
  }, []);

  return {
    emitCursorMove,
    emitPageChange,
    emitAnnotationAdd,
    emitAnnotationUpdate,
    emitAnnotationDelete,
    onAnnotationAdded,
    onAnnotationUpdated,
    onAnnotationDeleted,
  };
}
