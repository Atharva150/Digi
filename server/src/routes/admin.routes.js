import { Router } from 'express';
import { PERMISSIONS, ROLES } from '../config/rbac.js';
import {
  adminRevokeShareLink,
  getAdminOverview,
  investigateReport,
  listAllReports,
  listAllUsers,
  listSystemAuditLogs,
  listSystemShareRecords,
  updateUserAccountByAdmin
} from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission, requireRole } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  adminInvestigateReportSchema,
  adminUpdateUserSchema,
  adminUserListQuerySchema,
  uuidIdParamSchema
} from '../validators/rbac.schemas.js';

const router = Router();

router.use(requireAuth);
router.use(requireRole(ROLES.ADMIN));

router.get('/overview', requirePermission(PERMISSIONS.SYSTEM_RECORDS_MANAGE), getAdminOverview);

router.get(
  '/users',
  requirePermission(PERMISSIONS.USER_MANAGE),
  validate(adminUserListQuerySchema, 'query'),
  listAllUsers
);
router.patch(
  '/users/:id',
  requirePermission(PERMISSIONS.USER_MANAGE),
  validate(uuidIdParamSchema, 'params'),
  validate(adminUpdateUserSchema),
  updateUserAccountByAdmin
);

router.get('/reports', requirePermission(PERMISSIONS.REPORT_INVESTIGATE), listAllReports);
router.patch(
  '/reports/:id',
  requirePermission(PERMISSIONS.REPORT_INVESTIGATE),
  validate(uuidIdParamSchema, 'params'),
  validate(adminInvestigateReportSchema),
  investigateReport
);

router.get(
  '/records/shares',
  requirePermission(PERMISSIONS.SYSTEM_RECORDS_MANAGE),
  listSystemShareRecords
);
router.patch(
  '/records/shares/:id/revoke',
  requirePermission(PERMISSIONS.SYSTEM_RECORDS_MANAGE),
  validate(uuidIdParamSchema, 'params'),
  adminRevokeShareLink
);

router.get(
  '/audit-logs',
  requirePermission(PERMISSIONS.SYSTEM_RECORDS_MANAGE),
  listSystemAuditLogs
);

export default router;
