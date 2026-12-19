import { createHash, randomBytes } from 'node:crypto';
import type { RequestHandler } from 'express';
import { Workspace } from './models.ts';
import { Problem } from './analysis/error.ts';
const lifetime = 7 * 86400000;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export const workspace: RequestHandler = async (req, res, next) => {
  const origin = req.headers.origin;
  if (
    req.method !== 'GET' &&
    origin &&
    origin !== (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  )
    throw new Problem(403, 'ORIGIN', 'Unexpected request origin.');
  const token = req.cookies.workspace;
  let session =
    typeof token === 'string'
      ? await Workspace.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } })
      : null;
  if (!session) {
    const fresh = randomBytes(32).toString('hex');
    session = await Workspace.create({
      tokenHash: hash(fresh),
      expiresAt: new Date(Date.now() + lifetime),
    });
    res.cookie('workspace', fresh, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: lifetime + 86400000,
      path: '/api',
    });
    if (token) res.set('X-Workspace-Renewed', 'true');
  }
  res.locals.session = session;
  res.set('Cache-Control', 'no-store');
  next();
};
