// ─── User & Auth ───────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

// ─── Document ──────────────────────────────────────────────────────────────

export type DocumentStatus = 'processing' | 'ready' | 'error';

export interface Document {
  id: string;
  name: string;
  size: number;
  pageCount: number;
  status: DocumentStatus;
  thumbnailUrl?: string;
  ownerId: string;
  owner?: User;
  collaborators?: DocumentCollaborator[];
  versions?: DocumentVersion[];
  createdAt: string;
  updatedAt: string;
}

export type CollaboratorRole = 'viewer' | 'commenter' | 'editor' | 'owner';

export interface DocumentCollaborator {
  userId: string;
  documentId: string;
  role: CollaboratorRole;
  user?: User;
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  version: number;
  changesSummary?: string;
  createdById: string;
  createdAt: string;
}

// ─── Annotations ───────────────────────────────────────────────────────────

export type AnnotationType =
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'comment'
  | 'sticky-note'
  | 'text'
  | 'image'
  | 'rectangle'
  | 'circle'
  | 'arrow'
  | 'line'
  | 'freehand'
  | 'signature';

export interface AnnotationPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  pageIndex: number;
}

export interface TextStyle {
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  alignment?: 'left' | 'center' | 'right' | 'justify';
}

export interface Annotation {
  id: string;
  documentId: string;
  pageIndex: number;
  type: AnnotationType;
  position: AnnotationPosition;
  content?: string;
  style?: TextStyle & {
    strokeColor?: string;
    strokeWidth?: number;
    fillColor?: string;
    opacity?: number;
  };
  imageUrl?: string;
  fabricData?: Record<string, unknown>;
  authorId: string;
  author?: User;
  resolved?: boolean;
  replies?: AnnotationReply[];
  createdAt: string;
  updatedAt: string;
}

export interface AnnotationReply {
  id: string;
  annotationId: string;
  content: string;
  authorId: string;
  author?: User;
  createdAt: string;
}

// ─── Page Operations ────────────────────────────────────────────────────────

export type PageOperation =
  | { type: 'add'; afterIndex: number }
  | { type: 'delete'; pageIndex: number }
  | { type: 'rotate'; pageIndex: number; degrees: 90 | 180 | 270 }
  | { type: 'duplicate'; pageIndex: number }
  | { type: 'reorder'; fromIndex: number; toIndex: number };

// ─── Collaboration ──────────────────────────────────────────────────────────

export interface CollaboratorPresence {
  userId: string;
  userName: string;
  userAvatar?: string;
  color: string;
  currentPage: number;
  cursor?: { x: number; y: number };
  lastSeen: string;
}

export type CollaborationEvent =
  | { type: 'annotation:add'; annotation: Annotation }
  | { type: 'annotation:update'; annotationId: string; changes: Partial<Annotation> }
  | { type: 'annotation:delete'; annotationId: string }
  | { type: 'page:operation'; operation: PageOperation }
  | { type: 'presence:update'; presence: CollaboratorPresence }
  | { type: 'user:join'; userId: string; userName: string }
  | { type: 'user:leave'; userId: string };

// ─── AI Features ────────────────────────────────────────────────────────────

export type AIAction =
  | 'rewrite'
  | 'grammar'
  | 'summarize'
  | 'translate'
  | 'tone-professional'
  | 'tone-casual'
  | 'expand'
  | 'shorten';

export interface AIRequest {
  text: string;
  action: AIAction;
  language?: string;
  context?: string;
}

export interface AIResponse {
  original: string;
  result: string;
  action: AIAction;
}

// ─── Export ─────────────────────────────────────────────────────────────────

export type ExportFormat = 'pdf' | 'docx' | 'html' | 'markdown' | 'png' | 'jpg';

export interface ExportOptions {
  format: ExportFormat;
  pageRange?: { from: number; to: number };
  includeAnnotations?: boolean;
  quality?: number;
}

// ─── API Responses ──────────────────────────────────────────────────────────

export interface ApiResponse<T = void> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Editor State ───────────────────────────────────────────────────────────

export type EditorTool =
  | 'select'
  | 'text'
  | 'highlight'
  | 'underline'
  | 'strikethrough'
  | 'comment'
  | 'sticky-note'
  | 'rectangle'
  | 'circle'
  | 'arrow'
  | 'line'
  | 'freehand'
  | 'image'
  | 'signature'
  | 'eraser';

export interface EditorState {
  currentPage: number;
  totalPages: number;
  zoom: number;
  activeTool: EditorTool;
  activeAnnotationId?: string;
  isDirty: boolean;
  isCollaborating: boolean;
  collaborators: CollaboratorPresence[];
  history: { past: number; future: number };
}
