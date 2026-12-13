import { Router } from 'express';
import {
  getAlerts,
  postAcknowledgeAlert,
  postEvaluateAlerts,
  postResolveAlert
} from '../controllers/alerts.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { listAlertsQuerySchema } from '../validators/alerts.js';
import { objectIdParamSchema } from '../validators/common.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listAlertsQuerySchema }), getAlerts);
router.post('/evaluate', requireRole('admin', 'analyst'), postEvaluateAlerts);
router.post(
  '/:id/acknowledge',
  requireRole('admin', 'analyst'),
  validate({ params: objectIdParamSchema }),
  postAcknowledgeAlert
);
router.post(
  '/:id/resolve',
  requireRole('admin', 'analyst'),
  validate({ params: objectIdParamSchema }),
  postResolveAlert
);

export default router;
