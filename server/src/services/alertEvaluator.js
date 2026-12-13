import mongoose from 'mongoose';
import { detectDailyAnomalies } from '../domain/anomaly.js';
import { buildScopeMatch, evaluateBudget } from '../domain/budgetEval.js';
import { getMonthBounds, getMonthKey, toIsoDateString } from '../domain/dateRanges.js';
import { evaluateBudgetForecast, forecastMonthlySpend } from '../domain/forecast.js';
import { Alert } from '../models/Alert.js';
import { Budget } from '../models/Budget.js';
import { CostRecord } from '../models/CostRecord.js';

async function upsertAlertFromDescriptor(workspaceId, descriptor) {
  const result = await Alert.updateOne(
    { workspaceId, dedupeKey: descriptor.dedupeKey },
    {
      $setOnInsert: {
        workspaceId,
        type: descriptor.type,
        severity: descriptor.severity,
        status: 'open',
        title: descriptor.title,
        message: descriptor.message,
        details: descriptor.details || {},
        budgetId: descriptor.budgetId,
        periodKey: descriptor.periodKey,
        dedupeKey: descriptor.dedupeKey,
        createdAt: new Date()
      }
    },
    { upsert: true }
  );

  // Restore alerts that were only auto-resolved because their budget was disabled,
  // while leaving manually resolved alerts closed.
  if (result.matchedCount === 1) {
    await Alert.updateOne(
      {
        workspaceId,
        dedupeKey: descriptor.dedupeKey,
        status: 'resolved',
        'details.autoResolvedReason': 'budget_disabled'
      },
      {
        $set: {
          status: 'open',
          resolvedAt: null,
          title: descriptor.title,
          message: descriptor.message
        },
        $unset: { 'details.autoResolvedReason': '' }
      }
    );
  }
}

export async function resolveAlertsForDisabledBudget(workspaceId, budgetId, actorUserId = null) {
  const setFields = {
    status: 'resolved',
    resolvedAt: new Date(),
    'details.autoResolvedReason': 'budget_disabled'
  };
  if (actorUserId) {
    setFields.updatedBy = actorUserId;
  }

  return Alert.updateMany(
    {
      workspaceId,
      budgetId,
      type: { $in: ['budget_threshold', 'budget_forecast'] },
      status: { $in: ['open', 'acknowledged'] }
    },
    { $set: setFields }
  );
}

/**
 * Compute daily totals for a workspace (and optional budget scope) within a month.
 */
export async function getMonthlyDailyTotals(workspaceId, periodKey, scope = { dimension: 'all' }) {
  const { start, endExclusive } = getMonthBounds(periodKey);
  const wsId = new mongoose.Types.ObjectId(workspaceId);
  const scopeMatch = buildScopeMatch(scope);

  const rows = await CostRecord.aggregate([
    {
      $match: {
        workspaceId: wsId,
        usageDate: { $gte: start, $lt: endExclusive },
        ...scopeMatch
      }
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$usageDate', timezone: 'UTC' }
        },
        amountMinor: { $sum: '$amountMinor' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return rows.map((r) => ({ date: r._id, amountMinor: r.amountMinor }));
}

export async function evaluateSingleBudgetForMonth(workspaceId, budget, periodKey, asOfDate = new Date()) {
  if (!budget.enabled) return null;

  const dailyTotals = await getMonthlyDailyTotals(workspaceId, periodKey, budget.scope);
  const actualMinor = dailyTotals.reduce((sum, item) => sum + item.amountMinor, 0);

  const evalResult = evaluateBudget({ budget, actualMinor, periodKey });
  for (const alertDesc of evalResult.alerts) {
    await upsertAlertFromDescriptor(workspaceId, alertDesc);
  }

  // Auto-resolve open threshold alerts if spend dropped below threshold (e.g. after import deletion)
  const activeThresholdKeys = new Set(evalResult.alerts.map((a) => a.dedupeKey));
  const openThresholdAlerts = await Alert.find({
    workspaceId,
    budgetId: budget._id,
    periodKey,
    type: 'budget_threshold',
    status: 'open'
  });

  for (const alert of openThresholdAlerts) {
    if (!activeThresholdKeys.has(alert.dedupeKey)) {
      alert.status = 'resolved';
      alert.resolvedAt = new Date();
      await alert.save();
    }
  }

  const forecast = forecastMonthlySpend({
    dailyTotals,
    periodKey,
    asOfDate
  });
  const forecastAlert = evaluateBudgetForecast({ budget, forecast, periodKey });
  if (forecastAlert) {
    await upsertAlertFromDescriptor(workspaceId, forecastAlert);
  } else {
    await Alert.updateMany(
      {
        workspaceId,
        budgetId: budget._id,
        periodKey,
        type: 'budget_forecast',
        status: 'open'
      },
      { $set: { status: 'resolved', resolvedAt: new Date() } }
    );
  }

  return {
    ...evalResult,
    forecast
  };
}

export async function evaluateBudgetsForMonths(workspaceId, periodKeys = [], asOfDate = new Date()) {
  const uniqueKeys = [...new Set(periodKeys.filter(Boolean))];
  if (uniqueKeys.length === 0) return;

  const budgets = await Budget.find({ workspaceId, enabled: true }).lean();
  if (budgets.length === 0) return;

  for (const periodKey of uniqueKeys) {
    for (const budget of budgets) {
      await evaluateSingleBudgetForMonth(workspaceId, budget, periodKey, asOfDate);
    }
  }
}

export async function evaluateAnomaliesForWorkspace(workspaceId, referenceDate = null) {
  const wsId = new mongoose.Types.ObjectId(workspaceId);
  const matchStage = { workspaceId: wsId };

  if (referenceDate) {
    const start = new Date(referenceDate.getTime() - 45 * 24 * 60 * 60 * 1000);
    matchStage.usageDate = { $gte: start };
  }

  const rows = await CostRecord.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$usageDate', timezone: 'UTC' }
        },
        amountMinor: { $sum: '$amountMinor' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  const dailyTotals = rows.map((r) => ({ date: r._id, amountMinor: r.amountMinor }));
  const anomalies = detectDailyAnomalies({ dailyTotals });

  for (const anomaly of anomalies) {
    await upsertAlertFromDescriptor(workspaceId, anomaly);
  }

  return anomalies;
}

export async function evaluateWorkspaceAll(workspaceId) {
  const currentMonth = getMonthKey(new Date());
  const latestRecord = await CostRecord.findOne({ workspaceId })
    .sort({ usageDate: -1 })
    .select('usageDate')
    .lean();

  const periodKeys = [currentMonth];
  if (latestRecord?.usageDate) {
    periodKeys.push(getMonthKey(latestRecord.usageDate));
  }

  const asOf = latestRecord?.usageDate
    ? new Date(Math.max(latestRecord.usageDate.getTime(), Date.now()))
    : new Date();

  await evaluateBudgetsForMonths(workspaceId, periodKeys, asOf);
  const anomalies = await evaluateAnomaliesForWorkspace(workspaceId);

  return {
    evaluatedMonths: [...new Set(periodKeys)],
    asOfDate: toIsoDateString(asOf),
    anomaliesDetected: anomalies.length
  };
}
