import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    scope: {
      dimension: {
        type: String,
        enum: ['all', 'provider', 'service', 'team', 'project', 'environment'],
        required: true
      },
      value: {
        type: String,
        trim: true,
        maxlength: 120
      }
    },
    period: {
      type: String,
      enum: ['monthly'],
      required: true,
      default: 'monthly'
    },
    limitMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'limitMinor must be a positive integer'
      }
    },
    thresholds: {
      type: [Number],
      default: [50, 80, 100]
    },
    enabled: {
      type: Boolean,
      required: true,
      default: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

budgetSchema.index({ workspaceId: 1, enabled: 1 });

export const Budget = mongoose.model('Budget', budgetSchema);
