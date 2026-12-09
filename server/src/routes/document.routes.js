import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../config/rbac.js';
import {
  deleteDocument,
  getDocumentDetails,
  getVerificationHistory,
  listCategories,
  listDocuments,
  streamDocumentFile,
  updateDocument,
  updateVerificationStatus,
  uploadDocument
} from '../controllers/document.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission, requireRole } from '../middleware/rbac.js';
import { uploadDocumentFile } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  listDocumentsQuerySchema,
  updateDocumentSchema,
  updateVerificationSchema,
  uploadDocumentSchema,
  uuidParamSchema
} from '../validators/document.schemas.js';

const router = Router();

router.get('/categories', listCategories);

router.use(requireAuth);

// USER own-document operations
router.get(
  '/',
  requirePermission(PERMISSIONS.DOCUMENT_READ_OWN),
  validate(listDocumentsQuerySchema, 'query'),
  listDocuments
);
router.post(
  '/',
  requirePermission(PERMISSIONS.DOCUMENT_UPLOAD),
  uploadDocumentFile.single('file'),
  validate(uploadDocumentSchema),
  uploadDocument
);
router.patch(
  '/:id',
  requirePermission(PERMISSIONS.DOCUMENT_UPLOAD),
  validate(uuidParamSchema, 'params'),
  validate(updateDocumentSchema),
  updateDocument
);
router.delete(
  '/:id',
  requirePermission(PERMISSIONS.DOCUMENT_DELETE_OWN),
  validate(uuidParamSchema, 'params'),
  deleteDocument
);

// USER (own) or VERIFIER (explicitly shared) read operations
router.get(
  '/:id',
  requireRole(ROLES.USER, ROLES.VERIFIER),
  validate(uuidParamSchema, 'params'),
  getDocumentDetails
);
router.get(
  '/:id/view',
  requireRole(ROLES.USER, ROLES.VERIFIER),
  validate(uuidParamSchema, 'params'),
  streamDocumentFile
);
router.get(
  '/:id/download',
  requireRole(ROLES.USER, ROLES.VERIFIER),
  validate(uuidParamSchema, 'params'),
  streamDocumentFile
);
router.get(
  '/:id/verification-history',
  requireRole(ROLES.USER, ROLES.VERIFIER),
  validate(uuidParamSchema, 'params'),
  getVerificationHistory
);

// VERIFIER only: perform permitted verification operations on explicitly shared documents
router.patch(
  '/:id/verification',
  requirePermission(PERMISSIONS.DOCUMENT_VERIFY),
  validate(uuidParamSchema, 'params'),
  validate(updateVerificationSchema),
  updateVerificationStatus
);

export default router;
