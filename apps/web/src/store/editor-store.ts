import { create } from 'zustand';
import { devtools, subscribeWithSelector } from 'zustand/middleware';
import type { EditorTool, CollaboratorPresence } from '@pdf-editor/shared';

interface TextStyle {
  fontFamily: string;
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

interface EditorStore {
  // Document state
  documentId: string | null;
  documentName: string;
  pageCount: number;
  currentPage: number;
  zoom: number;
  isDirty: boolean;

  // Tool state
  activeTool: EditorTool;
  textStyle: TextStyle;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;

  // UI state
  showPagePanel: boolean;
  showPropertiesPanel: boolean;
  showAIPanel: boolean;
  showComments: boolean;
  darkMode: boolean;

  // Collaboration
  collaborators: CollaboratorPresence[];
  isConnected: boolean;

  // History
  canUndo: boolean;
  canRedo: boolean;

  // Actions
  setDocument: (id: string, name: string, pageCount: number) => void;
  setCurrentPage: (page: number) => void;
  setZoom: (zoom: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomFit: () => void;
  setActiveTool: (tool: EditorTool) => void;
  setTextStyle: (style: Partial<TextStyle>) => void;
  setStrokeColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setFillColor: (color: string) => void;
  setDirty: (dirty: boolean) => void;
  togglePagePanel: () => void;
  togglePropertiesPanel: () => void;
  toggleAIPanel: () => void;
  toggleComments: () => void;
  toggleDarkMode: () => void;
  setCollaborators: (collaborators: CollaboratorPresence[]) => void;
  updateCollaborator: (collaborator: CollaboratorPresence) => void;
  removeCollaborator: (userId: string) => void;
  setConnected: (connected: boolean) => void;
  setHistoryState: (canUndo: boolean, canRedo: boolean) => void;
}

const ZOOM_LEVELS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0];

export const useEditorStore = create<EditorStore>()(
  devtools(
    subscribeWithSelector((set) => ({
      documentId: null,
      documentName: '',
      pageCount: 0,
      currentPage: 0,
      zoom: 1.0,
      isDirty: false,

      activeTool: 'select',
      textStyle: {
        fontFamily: 'Helvetica',
        fontSize: 14,
        color: '#000000',
        bold: false,
        italic: false,
        underline: false,
      },
      strokeColor: '#000000',
      strokeWidth: 2,
      fillColor: 'transparent',

      showPagePanel: true,
      showPropertiesPanel: false,
      showAIPanel: false,
      showComments: false,
      darkMode: false,

      collaborators: [],
      isConnected: false,
      canUndo: false,
      canRedo: false,

      setDocument: (id, name, pageCount) =>
        set({ documentId: id, documentName: name, pageCount, currentPage: 0 }),

      setCurrentPage: (page) => set({ currentPage: page }),

      setZoom: (zoom) => set({ zoom: Math.min(Math.max(zoom, 0.25), 4) }),

      zoomIn: () =>
        set((s) => {
          const next = ZOOM_LEVELS.find((z) => z > s.zoom);
          return { zoom: next || Math.min(s.zoom + 0.25, 4) };
        }),

      zoomOut: () =>
        set((s) => {
          const prev = [...ZOOM_LEVELS].reverse().find((z) => z < s.zoom);
          return { zoom: prev || Math.max(s.zoom - 0.25, 0.25) };
        }),

      zoomFit: () => set({ zoom: 1.0 }),

      setActiveTool: (tool) => set({ activeTool: tool }),

      setTextStyle: (style) =>
        set((s) => ({ textStyle: { ...s.textStyle, ...style } })),

      setStrokeColor: (color) => set({ strokeColor: color }),
      setStrokeWidth: (width) => set({ strokeWidth: width }),
      setFillColor: (color) => set({ fillColor: color }),
      setDirty: (dirty) => set({ isDirty: dirty }),

      togglePagePanel: () => set((s) => ({ showPagePanel: !s.showPagePanel })),
      togglePropertiesPanel: () => set((s) => ({ showPropertiesPanel: !s.showPropertiesPanel })),
      toggleAIPanel: () => set((s) => ({ showAIPanel: !s.showAIPanel })),
      toggleComments: () => set((s) => ({ showComments: !s.showComments })),
      toggleDarkMode: () => set((s) => ({ darkMode: !s.darkMode })),

      setCollaborators: (collaborators) => set({ collaborators }),
      updateCollaborator: (collaborator) =>
        set((s) => ({
          collaborators: s.collaborators.some((c) => c.userId === collaborator.userId)
            ? s.collaborators.map((c) => (c.userId === collaborator.userId ? collaborator : c))
            : [...s.collaborators, collaborator],
        })),
      removeCollaborator: (userId) =>
        set((s) => ({ collaborators: s.collaborators.filter((c) => c.userId !== userId) })),
      setConnected: (connected) => set({ isConnected: connected }),
      setHistoryState: (canUndo, canRedo) => set({ canUndo, canRedo }),
    })),
    { name: 'editor-store' }
  )
);
