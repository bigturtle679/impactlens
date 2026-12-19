import mongoose from 'mongoose';
import app from './app.ts';
import { Snapshot, Workspace } from './models.ts';
const port = Number(process.env.PORT || 5000);
try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/impactlens', {
    serverSelectionTimeoutMS: 5000,
  });
  await Promise.all([Snapshot.init(), Workspace.init()]);
  app.listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('ImpactLens listening on port', port),
  );
} catch {
  console.error('Cannot initialise MongoDB. Check MONGODB_URI and start MongoDB.');
  process.exit(1);
}
