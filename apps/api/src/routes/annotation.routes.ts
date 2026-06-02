import { Router } from 'express';
import {
  listAnnotations, createAnnotation, updateAnnotation,
  deleteAnnotation, addReply, batchUpdateAnnotations,
} from '../controllers/annotation.controller';
import { authenticate, requireDocumentAccess } from '../middleware/auth.middleware';

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get('/', requireDocumentAccess('viewer'), listAnnotations);
router.post('/', requireDocumentAccess('commenter'), createAnnotation);
router.post('/batch', requireDocumentAccess('editor'), batchUpdateAnnotations);
router.patch('/:annotationId', requireDocumentAccess('commenter'), updateAnnotation);
router.delete('/:annotationId', requireDocumentAccess('commenter'), deleteAnnotation);
router.post('/:annotationId/replies', requireDocumentAccess('commenter'), addReply);

export default router;
