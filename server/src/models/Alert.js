import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true
    },
    type: {
      type: String,
      enum: ['budget_threshold', 'budget_forecast', 'anomaly'],
      required: true
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      required: true
    },
    status: {
      type: String,
      enum: ['open', 'acknowledged', 'resolved'],
      required: true,
      default: 'open'
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    budgetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Budget',
      default: undefined
    },
    periodKey: {
      type: String,
      trim: true,
      maxlength: 20,
      default: undefined
    },
    dedupeKey: {
      type: String,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    acknowledgedAt: {
      type: Date,
      default: null
    },
    resolvedAt: {
      type: Date,
      default: null
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    versionKey: false
  }
);

alertSchema.index({ workspaceId: 1, dedupeKey: 1 }, { unique: true });
alertSchema.index({ workspaceId: 1, status: 1, createdAt: -1 });

export const Alert = mongoose.model('Alert', alertSchema);
