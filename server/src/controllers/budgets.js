import {
  createBudget,
  deleteBudget,
  getBudgetById,
  listBudgets,
  updateBudget
} from '../services/budget.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getBudgets = asyncHandler(async (req, res) => {
  const budgets = await listBudgets(req.user.workspaceId);
  res.status(200).json({ budgets });
});

export const getBudget = asyncHandler(async (req, res) => {
  const budget = await getBudgetById(req.user.workspaceId, req.params.id);
  res.status(200).json({ budget });
});

export const postBudget = asyncHandler(async (req, res) => {
  const budget = await createBudget(req.user.workspaceId, req.user.id, req.body);
  res.status(201).json({ budget });
});

export const patchBudget = asyncHandler(async (req, res) => {
  const budget = await updateBudget(req.user.workspaceId, req.params.id, req.body, req.user.id);
  res.status(200).json({ budget });
});

export const removeBudget = asyncHandler(async (req, res) => {
  const result = await deleteBudget(req.user.workspaceId, req.params.id);
  res.status(200).json(result);
});
