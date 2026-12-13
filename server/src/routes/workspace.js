import { Router } from 'express';
import {
  deleteMember,
  getMembers,
  getWorkspaceDetails,
  patchMemberRole,
  patchWorkspaceDetails,
  postMember
} from '../controllers/workspace.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema } from '../validators/common.js';
import {
  createMemberSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema
} from '../validators/workspace.js';

const router = Router();

router.use(requireAuth);

router.get('/', getWorkspaceDetails);
router.patch(
  '/',
  requireRole('admin', 'analyst'),
  validate({ body: updateWorkspaceSchema }),
  patchWorkspaceDetails
);

router.get('/members', requireRole('admin'), getMembers);
router.post('/members', requireRole('admin'), validate({ body: createMemberSchema }), postMember);
router.patch(
  '/members/:id',
  requireRole('admin'),
  validate({ params: objectIdParamSchema, body: updateMemberRoleSchema }),
  patchMemberRole
);
router.delete(
  '/members/:id',
  requireRole('admin'),
  validate({ params: objectIdParamSchema }),
  deleteMember
);

export default router;
