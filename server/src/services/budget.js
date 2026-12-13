import mongoose from 'mongoose';
import { buildScopeMatch, evaluateBudget } from '../domain/budgetEval.js';
import { getMonthBounds, getMonthKey } from '../domain/dateRanges.js';
import { forecastMonthlySpend } from '../domain/forecast.js';
import { Alert } from '../models/Alert.js';
import { Budget } from '../models/Budget.js';
import { CostRecord } from '../models/CostRecord.js';
import { AppError } from '../utils/AppError.js';
import {
  evaluateSingleBudgetForMonth,
  getMonthlyDailyTotals,
  resolveAlertsForDisabledBudget
} from './alertEvaluator.js';

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Budget not found');
  }
}

async function enrichBudget(workspaceId, budgetDoc, periodKey = getMonthKey(new Date())) {
  const dailyTotals = await getMonthlyDailyTotals(workspaceId, periodKey, budgetDoc.scope);
  const actualMinor = dailyTotals.reduce((sum, item) => sum + item.amountMinor, 0);
  const evalResult = evaluateBudget({
    budget: budgetDoc,
    actualMinor,
    periodKey
  });
  const forecast = forecastMonthlySpend({
    dailyTotals,
    periodKey,
    asOfDate: new Date()
  });

  return {
    id: budgetDoc._id.toString(),
    name: budgetDoc.name,
    scope: budgetDoc.scope,
    period: budgetDoc.period,
    limitMinor: budgetDoc.limitMinor,
    thresholds: budgetDoc.thresholds,
    enabled: budgetDoc.enabled,
    createdBy: budgetDoc.createdBy?.toString(),
    createdAt: budgetDoc.createdAt,
    periodKey,
    actualMinor: evalResult.actualMinor,
    utilizationPct: evalResult.utilizationPct,
    crossedThresholds: evalResult.crossedThresholds,
    forecast
  };
}

export async function listBudgets(workspaceId, periodKey = getMonthKey(new Date())) {
  const budgets = await Budget.find({ workspaceId }).sort({ createdAt: -1 }).lean();
  return Promise.all(budgets.map((budget) => enrichBudget(workspaceId, budget, periodKey)));
}

export async function getBudgetById(workspaceId, budgetId, periodKey = getMonthKey(new Date())) {
  assertValidObjectId(budgetId);
  const budget = await Budget.findOne({ _id: budgetId, workspaceId }).lean();
  if (!budget) {
    throw new AppError(404, 'NOT_FOUND', 'Budget not found');
  }
  return enrichBudget(workspaceId, budget, periodKey);
}

async function getEvaluationMonthsForBudget(workspaceId, budget) {
  const currentMonth = getMonthKey(new Date());
  const wsId = new mongoose.Types.ObjectId(workspaceId);
  const scopeMatch = buildScopeMatch(budget.scope);
  const latestRecord = await CostRecord.findOne({ workspaceId: wsId, ...scopeMatch })
    .sort({ usageDate: -1 })
    .select('usageDate')
    .lean();

  const months = new Set([currentMonth]);
  let asOf = new Date();
  if (latestRecord?.usageDate) {
    months.add(getMonthKey(latestRecord.usageDate));
    if (latestRecord.usageDate > asOf) {
      asOf = latestRecord.usageDate;
    }
  }
  return { months: [...months], asOf };
}

export async function createBudget(workspaceId, userId, payload) {
  const budget = await Budget.create({
    workspaceId,
    createdBy: userId,
    name: payload.name,
    scope: payload.scope,
    period: payload.period,
    limitMinor: payload.limitMinor,
    thresholds: payload.thresholds,
    enabled: payload.enabled
  });

  if (budget.enabled) {
    const { months, asOf } = await getEvaluationMonthsForBudget(workspaceId, budget);
    for (const monthKey of months) {
      const monthAsOf = getMonthBounds(monthKey).endExclusive <= asOf ? getMonthBounds(monthKey).endExclusive : asOf;
      await evaluateSingleBudgetForMonth(workspaceId, budget, monthKey, monthAsOf);
    }
  }

  return enrichBudget(workspaceId, budget.toObject());
}

export async function updateBudget(workspaceId, budgetId, payload, actorUserId = null) {
  assertValidObjectId(budgetId);

  const budget = await Budget.findOne({ _id: budgetId, workspaceId });
  if (!budget) {
    throw new AppError(404, 'NOT_FOUND', 'Budget not found');
  }

  if (payload.name !== undefined) budget.name = payload.name;
  if (payload.scope !== undefined) budget.scope = payload.scope;
  if (payload.limitMinor !== undefined) budget.limitMinor = payload.limitMinor;
  if (payload.thresholds !== undefined) budget.thresholds = payload.thresholds;
  if (payload.enabled !== undefined) budget.enabled = payload.enabled;

  await budget.save();

  if (budget.enabled) {
    const { months, asOf } = await getEvaluationMonthsForBudget(workspaceId, budget);
    for (const monthKey of months) {
      await evaluateSingleBudgetForMonth(workspaceId, budget, monthKey, asOf);
    }
  } else {
    await resolveAlertsForDisabledBudget(workspaceId, budget._id, actorUserId);
  }

  return enrichBudget(workspaceId, budget.toObject());
}

export async function deleteBudget(workspaceId, budgetId) {
  assertValidObjectId(budgetId);

  const budget = await Budget.findOneAndDelete({ _id: budgetId, workspaceId });
  if (!budget) {
    throw new AppError(404, 'NOT_FOUND', 'Budget not found');
  }

  await Alert.updateMany(
    { workspaceId, budgetId: budget._id, status: { $in: ['open', 'acknowledged'] } },
    { $set: { status: 'resolved', resolvedAt: new Date() } }
  );

  return { deletedBudgetId: budgetId };
}
