import { Router } from 'express';
import { PERMISSIONS } from '../config/rbac.js';
import {
  createShareLink,
  getPublicSharedDocument,
  listShareLinks,
  revokeShareLink,
  streamPublicSharedFile
} from '../controllers/share.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { shareLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import {
  createShareSchema,
  shareIdParamSchema,
  shareTokenParamSchema
} from '../validators/share.schemas.js';

const router = Router();

// Public read-only share endpoints (rate-limited)
router.get(
  '/public/:token',
  shareLimiter,
  validate(shareTokenParamSchema, 'params'),
  getPublicSharedDocument
);
router.get(
  '/public/:token/file',
  shareLimiter,
  validate(shareTokenParamSchema, 'params'),
  streamPublicSharedFile
);

// Authenticated owner management endpoints
router.use(requireAuth);
router.use(requirePermission(PERMISSIONS.DOCUMENT_SHARE_VERIFIER));
router.get('/', listShareLinks);
router.post('/', validate(createShareSchema), createShareLink);
router.patch('/:id/revoke', validate(shareIdParamSchema, 'params'), revokeShareLink);

export default router;
