import 'dotenv/config';
import express from 'express';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'path';

import { config } from './config';
import authRoutes from './routes/auth.routes';
import documentRoutes from './routes/document.routes';
import annotationRoutes from './routes/annotation.routes';
import aiRoutes from './routes/ai.routes';
import exportRoutes from './routes/export.routes';
import { errorHandler, notFound } from './middleware/error.middleware';
import { setupCollaborationSocket } from './socket/collaboration.socket';

const app = express();
const server = http.createServer(app);

// Socket.io
const io = new SocketServer(server, {
  cors: { origin: config.cors.origins, credentials: true },
  pingTimeout: 60000,
});
setupCollaborationSocket(io);

// Security & middleware
app.use(helmet({ contentSecurityPolicy: false })); // CSP disabled for PDF serving
app.use(cors({ origin: config.cors.origins, credentials: true }));
app.use(compression());
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Global rate limiter
app.use(
  rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Static file serving (thumbnails, splits)
app.use('/api/files', express.static(path.resolve(config.storage.uploadDir), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.pdf')) {
      res.setHeader('Content-Type', 'application/pdf');
    }
  },
}));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/documents/:id/annotations', annotationRoutes);
app.use('/api/documents', exportRoutes);
app.use('/api/ai', aiRoutes);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(notFound);
app.use(errorHandler);

server.listen(config.port, () => {
  console.log(`API server running on http://localhost:${config.port}`);
  console.log(`Environment: ${config.nodeEnv}`);
});

export { app, server, io };
