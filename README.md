# PDF Editor — Native PDF Editing Platform

> Edit PDFs directly without converting to Word. Preserve original formatting, collaborate in real time, and use AI to enhance your documents.

---

## Architecture

```
pdf-editor/
├── apps/
│   ├── web/          # Next.js 14 frontend (PDF.js + Fabric.js)
│   └── api/          # Express + TypeScript backend
├── packages/
│   └── shared/       # Shared TypeScript types
├── docker/
│   └── nginx/        # Reverse proxy config
└── .github/
    └── workflows/    # CI/CD pipeline
```

### Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| PDF Rendering | PDF.js (native browser rendering) |
| Annotation Layer | Fabric.js canvas overlay |
| PDF Manipulation | pdf-lib (native PDF modification) |
| State Management | Zustand |
| Data Fetching | React Query |
| Backend | Express, TypeScript, Prisma ORM |
| Database | PostgreSQL 16 |
| Cache / Presence | Redis 7 |
| Real-time | Socket.io |
| AI | Anthropic Claude API |
| Auth | JWT (access + refresh tokens) |
| Storage | Local FS (S3-compatible via env flag) |
| Container | Docker + Docker Compose |
| CI/CD | GitHub Actions |

---

## Database Schema

```
users ─────────────────────────────────────────
  id, email, name, password, avatar

documents ─────────────────────────────────────
  id, name, filePath, size, pageCount, status
  ownerId → users

document_collaborators ────────────────────────
  documentId → documents
  userId → users
  role: viewer | commenter | editor | owner

document_versions ─────────────────────────────
  documentId → documents
  version, filePath, changesSummary

annotations ───────────────────────────────────
  id, documentId → documents
  pageIndex, type, positionX/Y, width, height
  content, style (JSON), fabricData (JSON)
  authorId → users

annotation_replies ────────────────────────────
  annotationId → annotations
  content, authorId → users
```

---

## Quick Start (Development)

### Option A — Docker (recommended)

```bash
git clone <repo> pdf-editor && cd pdf-editor
cp .env.example .env           # edit ANTHROPIC_API_KEY at minimum
docker-compose up -d           # starts postgres, redis, api, web
# open http://localhost:3000
```

### Option B — Local

```bash
# Prerequisites: Node 20+, PostgreSQL 16, Redis 7

cp .env.example .env           # fill in DATABASE_URL, REDIS_URL, etc.

# Install
cd apps/api && npm install && npx prisma migrate dev && npm run db:seed
cd ../web   && npm install

# Run both
npm run dev                    # from repo root
```

---

## API Reference

### Auth
| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Get tokens |
| POST | `/api/auth/refresh` | Refresh access token |
| GET  | `/api/auth/me` | Current user |

### Documents
| Method | Path | Description |
|---|---|---|
| GET    | `/api/documents` | List documents |
| POST   | `/api/documents` | Upload PDF (multipart) |
| GET    | `/api/documents/:id` | Get document |
| PATCH  | `/api/documents/:id` | Rename |
| DELETE | `/api/documents/:id` | Delete |
| GET    | `/api/documents/:id/file` | Serve raw PDF |

### Annotations
| Method | Path | Description |
|---|---|---|
| GET    | `/api/documents/:id/annotations` | List |
| POST   | `/api/documents/:id/annotations` | Create |
| POST   | `/api/documents/:id/annotations/batch` | Batch ops |
| PATCH  | `/api/documents/:id/annotations/:aid` | Update |
| DELETE | `/api/documents/:id/annotations/:aid` | Delete |

### AI
| Method | Path | Description |
|---|---|---|
| POST | `/api/ai/process` | Rewrite, grammar, translate, etc. |
| POST | `/api/ai/ocr` | Extract text from image |

### Export
| Method | Path | Description |
|---|---|---|
| POST | `/api/documents/:id/export` | Export as PDF (with annotations) |
| POST | `/api/documents/merge` | Merge multiple PDFs |
| POST | `/api/documents/:id/split` | Split PDF by page ranges |

---

## WebSocket Events

Connect: `io(WS_URL, { auth: { token: '<jwt>' } })`

| Client → Server | Server → Client | Description |
|---|---|---|
| `document:join` | — | Join document room |
| `collaboration:cursor` | `collaboration:cursor-move` | Live cursors |
| `collaboration:page-change` | `collaboration:page-changed` | Page sync |
| `annotation:add` | `annotation:added` | New annotation broadcast |
| `annotation:update` | `annotation:updated` | Edit broadcast |
| `annotation:delete` | `annotation:deleted` | Delete broadcast |
| — | `collaboration:user-joined` | User presence |
| — | `collaboration:user-left` | User left |

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `V` | Select tool |
| `T` | Text tool |
| `H` | Highlight tool |
| `R` | Rectangle |
| `E` | Ellipse |
| `D` | Freehand draw |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Ctrl+S` | Save |
| `Delete` | Delete selected annotation |
| `←` / `→` | Previous / next page |
| `PageUp` / `PageDown` | Navigate pages |

---

## PDF Editing Architecture

```
PDF URL
  ↓
PDF.js renders page → <canvas> (read-only pixel-perfect rendering)
  ↓
Fabric.js canvas overlaid (annotation & editing layer)
  ↓
User annotations saved as JSON to PostgreSQL
  ↓
On export: pdf-lib applies annotations back into the PDF binary
```

This avoids Word conversion entirely. The original PDF structure is never altered during editing — changes are stored as a layer and baked in only on export.

---

## Production Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full guide including SSL, backups, and scaling.
