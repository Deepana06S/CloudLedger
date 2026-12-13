import multer from 'multer';
import path from 'node:path';
import { AppError } from '../utils/AppError.js';

const MAX_CSV_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
  'application/octet-stream'
]);

const storage = multer.memoryStorage();

function csvFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ext !== '.csv' && !ALLOWED_MIME_TYPES.has(mime)) {
    return cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only .csv files are supported'));
  }

  if (ext && ext !== '.csv') {
    return cb(new AppError(400, 'INVALID_FILE_TYPE', 'Uploaded file must have a .csv extension'));
  }

  return cb(null, true);
}

export const uploadCsv = multer({
  storage,
  limits: {
    fileSize: MAX_CSV_BYTES,
    files: 1
  },
  fileFilter: csvFileFilter
});
