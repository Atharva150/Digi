import { Router } from 'express';
import { PERMISSIONS } from '../config/rbac.js';
import {
  grantVerifierAccess,
  listAssignedDocumentsForVerifier,
  listMyVerifierGrants,
  listVerifierDirectory,
  revokeVerifierAccess
} from '../controllers/verifier.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { grantVerifierAccessSchema, uuidIdParamSchema } from '../validators/rbac.schemas.js';

const router = Router();

router.use(requireAuth);

// USER endpoints: share own documents explicitly with a verifier
router.get(
  '/directory',
  requirePermission(PERMISSIONS.DOCUMENT_SHARE_VERIFIER),
  listVerifierDirectory
);
router.get(
  '/grants',
  requirePermission(PERMISSIONS.DOCUMENT_SHARE_VERIFIER),
  listMyVerifierGrants
);
router.post(
  '/grants',
  requirePermission(PERMISSIONS.DOCUMENT_SHARE_VERIFIER),
  validate(grantVerifierAccessSchema),
  grantVerifierAccess
);
router.patch(
  '/grants/:id/revoke',
  requirePermission(PERMISSIONS.DOCUMENT_SHARE_VERIFIER),
  validate(uuidIdParamSchema, 'params'),
  revokeVerifierAccess
);

// VERIFIER endpoint: list documents explicitly shared with this verifier
router.get(
  '/documents',
  requirePermission(PERMISSIONS.DOCUMENT_READ_SHARED),
  listAssignedDocumentsForVerifier
);

export default router;
