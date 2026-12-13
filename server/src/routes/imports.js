import { Router } from 'express';
import {
  commitImport,
  getImportById,
  getImports,
  previewImport,
  removeImport
} from '../controllers/imports.js';
import { requireAuth } from '../middleware/auth.js';
import { importRateLimiter } from '../middleware/rateLimit.js';
import { requireRole } from '../middleware/requireRole.js';
import { uploadCsv } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema } from '../validators/common.js';
import { commitImportBodySchema, listImportsQuerySchema } from '../validators/imports.js';

const router = Router();

router.use(requireAuth);

router.post(
  '/preview',
  requireRole('admin', 'analyst'),
  importRateLimiter,
  uploadCsv.single('file'),
  previewImport
);

router.post(
  '/',
  requireRole('admin', 'analyst'),
  importRateLimiter,
  uploadCsv.single('file'),
  validate({ body: commitImportBodySchema }),
  commitImport
);

router.get('/', validate({ query: listImportsQuerySchema }), getImports);
router.get('/:id', validate({ params: objectIdParamSchema }), getImportById);
router.delete(
  '/:id',
  requireRole('admin'),
  validate({ params: objectIdParamSchema }),
  removeImport
);

export default router;
