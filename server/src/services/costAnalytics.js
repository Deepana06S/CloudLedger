import mongoose from 'mongoose';
import { buildUtcDateFilter } from '../domain/dateRanges.js';
import { CostRecord } from '../models/CostRecord.js';
import { AppError } from '../utils/AppError.js';

const GROUP_FIELD_MAP = {
  provider: '$provider',
  service: '$service',
  team: '$team',
  project: '$project',
  environment: '$environment'
};

const SORT_FIELD_MAP = {
  usageDate: 'usageDate',
  amountMinor: 'amountMinor',
  service: 'service',
  provider: 'provider'
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildCostMatch(workspaceId, filters = {}) {
  const match = {
    workspaceId: new mongoose.Types.ObjectId(workspaceId)
  };

  if (filters.from || filters.to) {
    try {
      const dateFilter = buildUtcDateFilter({ from: filters.from, to: filters.to });
      if (dateFilter) {
        match.usageDate = dateFilter;
      }
    } catch (err) {
      throw new AppError(400, 'INVALID_DATE_FILTER', err.message);
    }
  }

  if (filters.provider) match.provider = filters.provider;
  if (filters.service) match.service = filters.service;
  if (filters.team) match.team = filters.team;
  if (filters.project) match.project = filters.project;
  if (filters.environment) match.environment = filters.environment;

  if (filters.importId) {
    if (!mongoose.isValidObjectId(filters.importId)) {
      throw new AppError(404, 'NOT_FOUND', 'Import job not found');
    }
    match.importId = new mongoose.Types.ObjectId(filters.importId);
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), 'i');
    match.$or = [
      { service: regex },
      { resourceId: regex },
      { description: regex },
      { team: regex },
      { project: regex }
    ];
  }

  return match;
}

export async function listCostRecords(workspaceId, query) {
  const { page = 1, limit = 25, sortBy = 'usageDate', sortDir = 'desc', ...filters } = query;
  const match = buildCostMatch(workspaceId, filters);
  const sortField = SORT_FIELD_MAP[sortBy] || 'usageDate';
  const sortOrder = sortDir === 'asc' ? 1 : -1;

  const skip = (page - 1) * limit;

  const [items, total, summaryAgg] = await Promise.all([
    CostRecord.find(match)
      .sort({ [sortField]: sortOrder, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CostRecord.countDocuments(match),
    CostRecord.aggregate([
      { $match: match },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } }
    ])
  ]);

  return {
    items,
    totalMinor: summaryAgg[0]?.totalMinor || 0,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getCostAnalytics(workspaceId, query) {
  const { groupBy = 'service', ...filters } = query;
  const match = buildCostMatch(workspaceId, filters);
  const groupExpr = GROUP_FIELD_MAP[groupBy] || '$service';
  const wsMatch = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };

  const [totalsAgg, dailyAgg, monthlyAgg, breakdownAgg, providers, services, teams, projects, environments] =
    await Promise.all([
      CostRecord.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalMinor: { $sum: '$amountMinor' },
            recordCount: { $sum: 1 }
          }
        }
      ]),
      CostRecord.aggregate([
        { $match: match },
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
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m', date: '$usageDate', timezone: 'UTC' }
            },
            amountMinor: { $sum: '$amountMinor' }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      CostRecord.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $ifNull: [groupExpr, 'Unassigned'] },
            amountMinor: { $sum: '$amountMinor' },
            count: { $sum: 1 }
          }
        },
        { $sort: { amountMinor: -1 } }
      ]),
      CostRecord.distinct('provider', wsMatch),
      CostRecord.distinct('service', wsMatch),
      CostRecord.distinct('team', wsMatch),
      CostRecord.distinct('project', wsMatch),
      CostRecord.distinct('environment', wsMatch)
    ]);

  return {
    totalMinor: totalsAgg[0]?.totalMinor || 0,
    recordCount: totalsAgg[0]?.recordCount || 0,
    groupBy,
    dailySeries: dailyAgg.map((row) => ({ date: row._id, amountMinor: row.amountMinor })),
    monthlySeries: monthlyAgg.map((row) => ({ month: row._id, amountMinor: row.amountMinor })),
    breakdown: breakdownAgg.map((row) => ({
      key: row._id || 'Unassigned',
      amountMinor: row.amountMinor,
      count: row.count
    })),
    dimensions: {
      providers: providers.filter(Boolean).sort(),
      services: services.filter(Boolean).sort(),
      teams: teams.filter(Boolean).sort(),
      projects: projects.filter(Boolean).sort(),
      environments: environments.filter(Boolean).sort()
    }
  };
}
