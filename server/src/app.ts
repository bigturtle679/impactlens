import express, { type ErrorRequestHandler, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { graph, impact } from '../../shared/graph.ts';
import { limits, type Analysis } from '../../shared/model.ts';
import { Problem, limit } from './analysis/error.ts';
import { Snapshot } from './models.ts';
import { demo } from './demo.ts';
import { run } from './run.ts';
import { workspace } from './workspace.ts';

const app = express(),
  api = express.Router();
app.disable('x-powered-by');
if (process.env.RENDER_EXTERNAL_URL) app.set('trust proxy', 1);
app.use('/api/v1', api);
const ok = (res: Response, data: unknown, meta?: unknown) =>
  res.json({ success: true, data, meta });
const missing = () =>
  new Problem(
    404,
    'NOT_FOUND',
    'Analysis or file unavailable. It may have expired or been deleted.',
  );
const unavailable = () => new Problem(503, 'DATABASE', 'Storage is unavailable. Please retry.');
api.use((_req, _res, next) =>
  mongoose.connection.readyState === 1 ? next() : next(unavailable()),
);
api.get('/health', (_req, res) => ok(res, { status: 'ready' }));
api.get('/demo.zip', (_req, res) => res.attachment('ecommerce-demo.zip').send(demo));
api.use(
  '/analyses',
  rateLimit({
    windowMs: 60000,
    limit: 150,
    handler: (_req, _res, next) =>
      next(new Problem(429, 'RATE', 'Too many requests. Retry in one minute.')),
  }),
  cookieParser(),
  workspace,
);
const upload = multer({
  limits: { fileSize: limits.upload + 1, files: 1, fields: 1, fieldSize: 1024 },
}).single('repository');
const name = z
  .string()
  .regex(/^[^\p{Cc}]+$/u)
  .trim()
  .min(1)
  .max(100);
async function save(res: Response, repositoryName: string, data: Buffer) {
  const session = res.locals.session;
  const result = await run(data);
  const doc = new Snapshot({
    ...result,
    workspaceId: session._id,
    expiresAt: session.expiresAt,
    repositoryName,
  });
  if (mongoose.mongo.BSON.calculateObjectSize(doc.toObject()) >= 16 * 1024 ** 2)
    limit('Snapshot too large.');
  await doc.save();
  ok(res.status(201), { _id: doc.id });
}
api.post('/analyses/demo', (_req, res) => save(res, 'ecommerce-demo', demo));
api.post(
  '/analyses',
  (req, res, next) => {
    if (!req.is('multipart/form-data'))
      throw new Problem(415, 'FORMAT', 'Upload a ZIP as multipart form data.');
    upload(req, res, (e) =>
      next(
        e instanceof multer.MulterError
          ? e
          : e
            ? new Problem(400, 'UPLOAD', 'Invalid upload.')
            : undefined,
      ),
    );
  },
  async (req, res) => {
    if (req.file && req.file.size > limits.upload) limit('ZIP exceeds 10 MiB.');
    const parsed = name.safeParse(req.body?.repositoryName);
    if (!parsed.success || !req.file)
      throw new Problem(400, 'INPUT', 'Provide a ZIP and a repository name of 1–100 characters.');
    if (!/\.zip$/i.test(req.file.originalname))
      throw new Problem(415, 'FORMAT', 'Select a .zip file.');
    await save(res, parsed.data, req.file.buffer);
  },
);
const owned = (res: Response) => ({
  workspaceId: res.locals.session._id,
  expiresAt: { $gt: new Date() },
});
api.get('/analyses', async (req, res) => {
  const { page, size } = z
    .object({
      page: z.coerce.number().int().min(1).max(10000).default(1),
      size: z.coerce.number().int().min(1).max(100).default(15),
    })
    .parse(req.query);
  const filter = owned(res);
  const [rows, total] = await Promise.all([
    Snapshot.find(filter, 'repositoryName createdAt expiresAt status statistics')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * size)
      .limit(size)
      .lean(),
    Snapshot.countDocuments(filter),
  ]);
  ok(res, rows, { page, size, total, expiresAt: res.locals.session.expiresAt });
});
api.param('id', (_req, _res, next, id) =>
  next(
    /^[a-f\d]{24}$/i.test(id) ? undefined : new Problem(400, 'ID', 'Invalid analysis identifier.'),
  ),
);
api.delete('/analyses/:id', async (req, res) => {
  if (!(await Snapshot.deleteOne({ ...owned(res), _id: req.params.id })).deletedCount)
    throw missing();
  res.sendStatus(204);
});
api.get(['/analyses/:id', '/analyses/:id/:view'], async (req, res) => {
  const row = await Snapshot.findOne({ ...owned(res), _id: req.params.id }, '-workspaceId').lean();
  if (!row) throw missing();
  const a = row as unknown as Analysis;
  const { includeTypes, file, format } = z
    .object({
      includeTypes: z.enum(['true', 'false']).optional(),
      file: z.string().optional(),
      format: z.literal('json').optional(),
    })
    .parse(req.query);
  const view = req.params.view;
  if (!view) return ok(res, a);
  if (view === 'export') {
    res.attachment('impactlens.json');
    return res.json({ ...a, format: format ?? 'json' });
  }
  const g = graph(
    a.files.map((f) => f.path),
    a.edges,
    includeTypes === 'true',
  );
  if (view === 'graph') return ok(res, { files: a.files, edges: g.edges });
  if (view === 'cycles') return ok(res, g.groups);
  if (view === 'impact') {
    if (!file) throw new Problem(400, 'FILE', 'Select a file.');
    if (!g.dependencies.has(file)) throw missing();
    const report = impact(g, file);
    return ok(res, {
      ...report,
      affected: report.affected.map((item) => ({ ...item, via: report.pathTo(item.path) })),
    });
  }
  throw missing();
});
app.use('/api', () => {
  throw missing();
});
const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
app.use(express.static(dist));
app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }));
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  let problem = new Problem(500, 'INTERNAL', 'Unable to complete this request.');
  if (err instanceof Problem) problem = err;
  else if (err instanceof z.ZodError)
    problem = new Problem(400, 'QUERY', 'Invalid query parameters.');
  else if (err instanceof multer.MulterError)
    problem = new Problem(
      err.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
      'UPLOAD',
      'Check upload fields and the 10 MiB limit.',
    );
  else if (err instanceof mongoose.Error || err instanceof mongoose.mongo.MongoError)
    problem = unavailable();
  const { status, code, message } = problem;
  res.status(status).json({ success: false, error: { code, message } });
};
app.use(errors);
export default app;
