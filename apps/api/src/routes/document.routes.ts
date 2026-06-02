import { Router } from 'express';
import {
  uploadDocument, listDocuments, getDocument, deleteDocument,
  renameDocument, serveDocument, addCollaborator, removeCollaborator,
} from '../controllers/document.controller';
import { authenticate, requireDocumentAccess } from '../middleware/auth.middleware';
import { uploadPDF } from '../middleware/upload.middleware';

const router = Router();

router.use(authenticate);

router.get('/', listDocuments);
router.post('/', uploadPDF, uploadDocument);
router.get('/:id', requireDocumentAccess('viewer'), getDocument);
router.patch('/:id', requireDocumentAccess('editor'), renameDocument);
router.delete('/:id', requireDocumentAccess('owner'), deleteDocument);
router.get('/:id/file', requireDocumentAccess('viewer'), serveDocument);
router.post('/:id/collaborators', requireDocumentAccess('owner'), addCollaborator);
router.delete('/:id/collaborators/:userId', requireDocumentAccess('owner'), removeCollaborator);

export default router;
