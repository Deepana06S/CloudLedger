import mongoose from 'mongoose';

const rejectedSampleSchema = new mongoose.Schema(
  {
    row: { type: Number, required: true },
    reason: { type: String, required: true },
    excerpt: { type: String, default: '' }
  },
  { _id: false }
);

const importJobSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    filename: {
      type: String,
      required: true,
      trim: true
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 0
    },
    status: {
      type: String,
      enum: ['processing', 'completed', 'completed_with_errors', 'failed'],
      required: true,
      default: 'processing'
    },
    mapping: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    totalRows: { type: Number, default: 0, min: 0 },
    insertedRows: { type: Number, default: 0, min: 0 },
    duplicateRows: { type: Number, default: 0, min: 0 },
    rejectedRows: { type: Number, default: 0, min: 0 },
    rejectedSample: {
      type: [rejectedSampleSchema],
      default: []
    },
    dateRange: {
      from: { type: Date, default: null },
      to: { type: Date, default: null }
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    finishedAt: {
      type: Date,
      default: null
    },
    errorMessage: {
      type: String,
      default: undefined
    }
  },
  {
    versionKey: false
  }
);

importJobSchema.index({ workspaceId: 1, startedAt: -1 });

export const ImportJob = mongoose.model('ImportJob', importJobSchema);
