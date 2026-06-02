import { Response } from 'express';
import { z } from 'zod';
import { processAIAction, extractTextFromImage } from '../services/ai.service';
import { AuthRequest } from '../middleware/auth.middleware';

const aiRequestSchema = z.object({
  text: z.string().min(1).max(10000),
  action: z.enum(['rewrite', 'grammar', 'summarize', 'translate', 'tone-professional', 'tone-casual', 'expand', 'shorten']),
  language: z.string().optional(),
});

export async function processAI(req: AuthRequest, res: Response) {
  const { text, action, language } = aiRequestSchema.parse(req.body);

  try {
    const result = await processAIAction(text, action, language);
    res.json({ success: true, data: { original: text, result, action } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI processing failed';
    res.status(503).json({ success: false, error: message });
  }
}

export async function ocrImage(req: AuthRequest, res: Response) {
  const { imageBase64, mimeType } = z.object({
    imageBase64: z.string(),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
  }).parse(req.body);

  try {
    const text = await extractTextFromImage(imageBase64, mimeType);
    res.json({ success: true, data: { text } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'OCR processing failed';
    res.status(503).json({ success: false, error: message });
  }
}
