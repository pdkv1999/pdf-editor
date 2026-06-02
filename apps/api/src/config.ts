import path from 'path';

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  jwt: {
    secret: process.env.JWT_SECRET || 'change-me-in-production',
  },

  storage: {
    type: (process.env.STORAGE_TYPE || 'local') as 'local' | 's3',
    uploadDir: path.resolve(process.env.UPLOAD_DIR || './uploads'),
    maxFileSize: 100 * 1024 * 1024, // 100 MB
  },

  s3: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    region: process.env.AWS_REGION || 'us-east-1',
    bucket: process.env.AWS_S3_BUCKET || '',
  },

  ai: {
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
  },

  cors: {
    // Accept comma-separated list + always allow localhost in dev
    origins: [
      ...(process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map(o => o.trim()),
      ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:3000', 'http://localhost:3001'] : []),
    ],
  },

  rateLimit: {
    windowMs: 15 * 60 * 1000,
    max: 200,
  },
};
