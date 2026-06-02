import { Router } from 'express';
import { processAI, ocrImage } from '../controllers/ai.controller';
import { authenticate } from '../middleware/auth.middleware';
import rateLimit from 'express-rate-limit';

const aiRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  message: { success: false, error: 'Too many AI requests. Please wait a moment.' },
});

const router = Router();
router.use(authenticate);
router.use(aiRateLimit);

router.post('/process', processAI);
router.post('/ocr', ocrImage);

export default router;
