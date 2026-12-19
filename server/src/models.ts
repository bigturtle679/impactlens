import mongoose, { Schema } from 'mongoose';
const expiry = { type: Date, required: true, expires: 0 };
const options = { timestamps: { createdAt: true, updatedAt: false }, versionKey: false } as const;
export const Workspace = mongoose.model(
  'Workspace',
  new Schema(
    {
      tokenHash: { type: String, required: true, unique: true },
      expiresAt: expiry,
    },
    options,
  ),
);

// A snapshot is produced only by the worker. Store it atomically, with indexed ownership.
const snapshot = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, required: true },
    repositoryName: { type: String, required: true },
    expiresAt: expiry,
    status: { type: String, enum: ['completed', 'partial'], required: true },
    statistics: { type: Schema.Types.Mixed, required: true },
    files: [Schema.Types.Mixed],
    edges: [Schema.Types.Mixed],
    warnings: [Schema.Types.Mixed],
    external: [Schema.Types.Mixed],
    circularGroups: [Schema.Types.Mixed],
    assets: Number,
    analyzerVersion: String,
  },
  options,
);
snapshot.index({ workspaceId: 1, createdAt: -1, _id: -1 });
export const Snapshot = mongoose.model('Analysis', snapshot);
