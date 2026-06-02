import { Router } from 'express';
import { exportPDF, mergePDFDocuments, splitPDFDocument } from '../controllers/export.controller';
import { authenticate, requireDocumentAccess } from '../middleware/auth.middleware';

const router = Router({ mergeParams: true });
router.use(authenticate);

router.post('/:id/export', requireDocumentAccess('viewer'), exportPDF);
router.post('/merge', authenticate, mergePDFDocuments);
router.post('/:id/split', requireDocumentAccess('editor'), splitPDFDocument);

export default router;
