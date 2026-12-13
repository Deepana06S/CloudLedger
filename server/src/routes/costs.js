import { Router } from 'express';
import { getAnalytics, getCosts } from '../controllers/costs.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { analyticsQuerySchema, listCostsQuerySchema } from '../validators/costs.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listCostsQuerySchema }), getCosts);
router.get('/analytics', validate({ query: analyticsQuerySchema }), getAnalytics);

export default router;
