import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      default: 'USD',
      immutable: true,
      match: /^[A-Z]{3}$/
    },
    requiredTagKeys: {
      type: [String],
      default: ['team']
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

export const Workspace = mongoose.model('Workspace', workspaceSchema);
