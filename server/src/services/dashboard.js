import mongoose from 'mongoose';
import { buildScopeMatch, evaluateBudget } from '../domain/budgetEval.js';
import {
  buildUtcDateFilter,
  getMonthBounds,
  getMonthKey,
  getPreviousMonthKey
} from '../domain/dateRanges.js';
import { forecastMonthlySpend } from '../domain/forecast.js';
import { Alert } from '../models/Alert.js';
import { Budget } from '../models/Budget.js';
import { CostRecord } from '../models/CostRecord.js';
import { ImportJob } from '../models/ImportJob.js';
import { AppError } from '../utils/AppError.js';

async function groupBreakdown(match, field, limit = 8) {
  const rows = await CostRecord.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $ifNull: [`$${field}`, 'Unassigned'] },
        amountMinor: { $sum: '$amountMinor' }
      }
    },
    { $sort: { amountMinor: -1 } },
    { $limit: limit }
  ]);

  return rows.map((row) => ({
    key: row._id || 'Unassigned',
    amountMinor: row.amountMinor
  }));
}

export async function getDashboardSummary(workspaceId, query = {}) {
  const wsId = new mongoose.Types.ObjectId(workspaceId);
  const baseMatch = { workspaceId: wsId };

  if (query.provider) baseMatch.provider = query.provider;
  if (query.team) baseMatch.team = query.team;
  if (query.environment) baseMatch.environment = query.environment;

  const filteredMatch = { ...baseMatch };
  if (query.from || query.to) {
    try {
      const range = buildUtcDateFilter({ from: query.from, to: query.to });
      if (range) filteredMatch.usageDate = range;
    } catch (err) {
      throw new AppError(400, 'INVALID_DATE_FILTER', err.message);
    }
  }

  const targetMonthKey = query.month || getMonthKey(new Date());
  const prevMonthKey = getPreviousMonthKey(targetMonthKey);
  const currBounds = getMonthBounds(targetMonthKey);
  const prevBounds = getMonthBounds(prevMonthKey);

  const [
    totalAgg,
    currentMonthAgg,
    previousMonthAgg,
    dailyTrendAgg,
    currentMonthDailyAgg,
    byProvider,
    byService,
    byTeam,
    byProject,
    byEnvironment,
    activeBudgets,
    openAlertsCount,
    recentImports,
    recentAlerts
  ] = await Promise.all([
    CostRecord.aggregate([
      { $match: filteredMatch },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } }
    ]),
    CostRecord.aggregate([
      {
        $match: {
          ...baseMatch,
          usageDate: { $gte: currBounds.start, $lt: currBounds.endExclusive }
        }
      },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } }
    ]),
    CostRecord.aggregate([
      {
        $match: {
          ...baseMatch,
          usageDate: { $gte: prevBounds.start, $lt: prevBounds.endExclusive }
        }
      },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } }
    ]),
    CostRecord.aggregate([
      { $match: filteredMatch },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$usageDate', timezone: 'UTC' }
          },
          amountMinor: { $sum: '$amountMinor' }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    CostRecord.aggregate([
      {
        $match: {
          ...baseMatch,
          usageDate: { $gte: currBounds.start, $lt: currBounds.endExclusive }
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
    ]),
    groupBreakdown(filteredMatch, 'provider', 6),
    groupBreakdown(filteredMatch, 'service', 8),
    groupBreakdown(filteredMatch, 'team', 8),
    groupBreakdown(filteredMatch, 'project', 8),
    groupBreakdown(filteredMatch, 'environment', 6),
    Budget.find({ workspaceId: wsId, enabled: true }).sort({ createdAt: -1 }).lean(),
    Alert.countDocuments({ workspaceId: wsId, status: 'open' }),
    ImportJob.find({ workspaceId: wsId })
      .sort({ startedAt: -1 })
      .limit(5)
      .select('filename status totalRows insertedRows rejectedRows startedAt')
      .lean(),
    Alert.find({ workspaceId: wsId })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean()
  ]);

  const totalSpendMinor = totalAgg[0]?.totalMinor || 0;
  const currentMonthMinor = currentMonthAgg[0]?.totalMinor || 0;
  const previousMonthMinor = previousMonthAgg[0]?.totalMinor || 0;
  const monthOverMonthDeltaMinor = currentMonthMinor - previousMonthMinor;
  const monthOverMonthPct =
    previousMonthMinor !== 0
      ? Number(((monthOverMonthDeltaMinor * 100) / Math.abs(previousMonthMinor)).toFixed(1))
      : null;

  const evaluatedBudgets = await Promise.all(
    activeBudgets.map(async (budget) => {
      const scopeMatch = buildScopeMatch(budget.scope);
      const spendAgg = await CostRecord.aggregate([
        {
          $match: {
            workspaceId: wsId,
            usageDate: { $gte: currBounds.start, $lt: currBounds.endExclusive },
            ...scopeMatch
          }
        },
        { $group: { _id: null, actualMinor: { $sum: '$amountMinor' } } }
      ]);
      const actualMinor = spendAgg[0]?.actualMinor || 0;
      const evalRes = evaluateBudget({
        budget,
        actualMinor,
        periodKey: targetMonthKey
      });
      return {
        id: budget._id.toString(),
        name: budget.name,
        scope: budget.scope,
        limitMinor: budget.limitMinor,
        actualMinor: evalRes.actualMinor,
        utilizationPct: evalRes.utilizationPct
      };
    })
  );

  const averageBudgetUtilizationPct =
    evaluatedBudgets.length > 0
      ? Number(
          (
            evaluatedBudgets.reduce((sum, b) => sum + b.utilizationPct, 0) /
            evaluatedBudgets.length
          ).toFixed(1)
        )
      : 0;

  const forecast = forecastMonthlySpend({
    dailyTotals: currentMonthDailyAgg.map((r) => ({ date: r._id, amountMinor: r.amountMinor })),
    periodKey: targetMonthKey,
    asOfDate: new Date()
  });

  return {
    summary: {
      totalSpendMinor,
      currentMonthKey: targetMonthKey,
      currentMonthMinor,
      previousMonthKey: prevMonthKey,
      previousMonthMinor,
      monthOverMonthDeltaMinor,
      monthOverMonthPct,
      activeBudgetsCount: activeBudgets.length,
      averageBudgetUtilizationPct,
      openAlertsCount
    },
    forecast,
    dailyTrend: dailyTrendAgg.map((row) => ({ date: row._id, amountMinor: row.amountMinor })),
    breakdowns: {
      byProvider,
      byService,
      byTeam,
      byProject,
      byEnvironment
    },
    budgets: evaluatedBudgets,
    recentImports,
    recentAlerts
  };
}
