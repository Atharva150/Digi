import { Router } from 'express';
import { PERMISSIONS } from '../config/rbac.js';
import { listMyReports, submitReport } from '../controllers/report.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { submitReportSchema } from '../validators/rbac.schemas.js';

const router = Router();

router.use(requireAuth);
router.post('/', requirePermission(PERMISSIONS.REPORT_SUBMIT), validate(submitReportSchema), submitReport);
router.get('/mine', requirePermission(PERMISSIONS.REPORT_SUBMIT), listMyReports);

export default router;

