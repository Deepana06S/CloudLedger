import mongoose from 'mongoose';

const costRecordSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true
    },
    importId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ImportJob',
      required: true
    },
    usageDate: {
      type: Date,
      required: true
    },
    provider: {
      type: String,
      enum: ['aws', 'azure', 'gcp', 'other'],
      required: true,
      default: 'other'
    },
    service: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    account: { type: String, trim: true, maxlength: 120 },
    region: { type: String, trim: true, maxlength: 80 },
    team: { type: String, trim: true, maxlength: 100 },
    project: { type: String, trim: true, maxlength: 100 },
    environment: { type: String, trim: true, maxlength: 60 },
    resourceId: { type: String, trim: true, maxlength: 256 },
    description: { type: String, trim: true, maxlength: 500 },
    tags: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined
    },
    amountMinor: {
      type: Number,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'amountMinor must be an integer'
      }
    },
    usageQuantity: {
      type: Number
    },
    usageUnit: {
      type: String,
      trim: true,
      maxlength: 60
    },
    dedupeHash: {
      type: String,
      required: true
    }
  },
  {
    versionKey: false
  }
);

costRecordSchema.index({ workspaceId: 1, dedupeHash: 1 }, { unique: true });
costRecordSchema.index({ workspaceId: 1, usageDate: 1 });
costRecordSchema.index({ workspaceId: 1, service: 1, usageDate: 1 });
costRecordSchema.index({ workspaceId: 1, team: 1, usageDate: 1 });
costRecordSchema.index({ workspaceId: 1, importId: 1 });

export const CostRecord = mongoose.model('CostRecord', costRecordSchema);
