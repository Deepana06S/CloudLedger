import {
  commitCsvImport,
  deleteImportJob,
  getImportJobById,
  listImportJobs,
  previewCsvFile
} from '../services/import.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const previewImport = asyncHandler(async (req, res) => {
  const preview = await previewCsvFile(req.file);
  res.status(200).json(preview);
});

export const commitImport = asyncHandler(async (req, res) => {
  const importJob = await commitCsvImport({
    workspaceId: req.user.workspaceId,
    workspaceCurrency: req.workspace.currency,
    userId: req.user.id,
    file: req.file,
    mappingJson: req.body.mapping,
    defaultProvider: req.body.defaultProvider,
    dateFormat: req.body.dateFormat
  });

  res.status(201).json({ importJob });
});

export const getImports = asyncHandler(async (req, res) => {
  const result = await listImportJobs(req.user.workspaceId, req.query);
  res.status(200).json(result);
});

export const getImportById = asyncHandler(async (req, res) => {
  const importJob = await getImportJobById(req.user.workspaceId, req.params.id);
  res.status(200).json({ importJob });
});

export const removeImport = asyncHandler(async (req, res) => {
  const result = await deleteImportJob(req.user.workspaceId, req.params.id);
  res.status(200).json(result);
});
