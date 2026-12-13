import mongoose from 'mongoose';
import { Alert } from '../models/Alert.js';
import { AppError } from '../utils/AppError.js';
import { evaluateWorkspaceAll } from './alertEvaluator.js';

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Alert not found');
  }
}

export async function listAlerts(workspaceId, { page = 1, limit = 20, status, type, severity } = {}) {
  const filter = { workspaceId };
  if (status) filter.status = status;
  if (type) filter.type = type;
  if (severity) filter.severity = severity;

  const skip = (page - 1) * limit;
  const [items, total, openCount] = await Promise.all([
    Alert.find(filter)
      .populate('updatedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Alert.countDocuments(filter),
    Alert.countDocuments({ workspaceId, status: 'open' })
  ]);

  return {
    items,
    openCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function acknowledgeAlert(workspaceId, alertId, userId) {
  assertValidObjectId(alertId);

  const alert = await Alert.findOne({ _id: alertId, workspaceId });
  if (!alert) {
    throw new AppError(404, 'NOT_FOUND', 'Alert not found');
  }

  if (alert.status === 'resolved') {
    throw new AppError(400, 'INVALID_ALERT_STATE', 'Resolved alerts cannot be acknowledged');
  }

  if (alert.status === 'open') {
    alert.status = 'acknowledged';
    alert.acknowledgedAt = new Date();
    alert.updatedBy = userId;
    await alert.save();
  }

  return alert.toObject();
}

export async function resolveAlert(workspaceId, alertId, userId) {
  assertValidObjectId(alertId);

  const alert = await Alert.findOne({ _id: alertId, workspaceId });
  if (!alert) {
    throw new AppError(404, 'NOT_FOUND', 'Alert not found');
  }

  if (alert.status !== 'resolved') {
    alert.status = 'resolved';
    alert.resolvedAt = new Date();
    alert.updatedBy = userId;
    await alert.save();
  }

  return alert.toObject();
}

export async function runManualEvaluation(workspaceId) {
  return evaluateWorkspaceAll(workspaceId);
}
