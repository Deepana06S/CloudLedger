import { Router } from 'express';
import {
  getBudget,
  getBudgets,
  patchBudget,
  postBudget,
  removeBudget
} from '../controllers/budgets.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { createBudgetSchema, updateBudgetSchema } from '../validators/budgets.js';
import { objectIdParamSchema } from '../validators/common.js';

const router = Router();

router.use(requireAuth);

router.get('/', getBudgets);
router.get('/:id', validate({ params: objectIdParamSchema }), getBudget);
router.post('/', requireRole('admin', 'analyst'), validate({ body: createBudgetSchema }), postBudget);
router.patch(
  '/:id',
  requireRole('admin', 'analyst'),
  validate({ params: objectIdParamSchema, body: updateBudgetSchema }),
  patchBudget
);
router.delete(
  '/:id',
  requireRole('admin', 'analyst'),
  validate({ params: objectIdParamSchema }),
  removeBudget
);

export default router;
