import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import app from '../src/app.ts';
import { Snapshot, Workspace } from '../src/models.ts';
import { zip } from './fixture.ts';
const dbName = 'impactlens_test_' + randomUUID().replaceAll('-', '');
const url = '/api/v1/analyses';
const agent = request.agent(app);
let id: string;
beforeAll(async () => {
  const port = Number(process.env.TEST_MONGO_PORT || 27017);
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/' + dbName, {
    serverSelectionTimeoutMS: 3000,
  });
  await Promise.all([Workspace.init(), Snapshot.init()]);
});
afterAll(async () => {
  if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1)
    await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
it('starts with private empty history', async () => {
  const r = await agent.get(url).expect(200);
  expect(r.body.data).toEqual([]);
  expect(r.headers['set-cookie'][0]).toContain('HttpOnly');
});
it('stores structural results only', async () => {
  const result = await agent
    .post(url)
    .field('repositoryName', '  demo  ')
    .attach('repository', zip({ 'a.ts': "import './b'; // NEVER_STORE", 'b.ts': '' }), 'test.zip')
    .expect(201);
  id = url + '/' + result.body.data._id;
  const r = await agent.get(id).expect(200);
  expect(r.body.data.repositoryName).toBe('demo');
  expect(r.text).not.toMatch(/NEVER_STORE|workspaceId|tokenHash/);
});
it('serves edges and paths', async () => {
  expect((await agent.get(id + '/graph')).body.data.edges).toHaveLength(1);
  expect((await agent.get(id + '/impact?file=b.ts')).body.data.affected[0].via).toEqual([
    'a.ts',
    'b.ts',
  ]);
  await agent.get(id + '/impact?file=x').expect(404);
  await agent.get(id + '/impact').expect(400);
});
it('protects all reads and deletion', async () => {
  const other = request.agent(app);
  for (const suffix of ['', '/export', '/graph', '/impact?file=b.ts', '/cycles'])
    await other.get(id + suffix).expect(404);
  await other.delete(id).expect(404);
  await agent.get(id).expect(200);
});
it('exports JSON', async () => {
  const r = await agent.get(id + '/export?format=json').expect(200);
  expect(r.body.files.length).toBe(2);
});
it('analyses real demo and paginates history', async () => {
  const result = await agent.post(url + '/demo').expect(201);
  const demo = url + '/' + result.body.data._id;
  expect((await agent.get(demo + '/cycles')).body.data).toHaveLength(1);
  const history = await agent.get(url + '?page=2&size=1').expect(200);
  expect(history.body.meta.total).toBe(2);
  expect(history.body.data[0].repositoryName).toBe('demo');
  await agent.delete(demo).expect(204);
  await agent.get(demo).expect(404);
});
it('validates ids and query ranges', async () => {
  await agent.get(url + '/invalid').expect(400);
  await agent.get(url + '?size=0').expect(400);
  await agent.get(id + '/graph?includeTypes=x').expect(400);
});
it.each([
  ['bad.zip', 400],
  ['x.tar', 415],
])('rejects invalid %s', async (filename, status) => {
  await agent
    .post(url)
    .field('repositoryName', 'test')
    .attach('repository', Buffer.from('bad'), filename)
    .expect(status);
});
it('rejects missing fields, unsafe origin and oversized upload', async () => {
  await agent.post(url).field('repositoryName', ' ').expect(400);
  await agent
    .post(url + '/demo')
    .set('Origin', 'https://example.org')
    .expect(403);
  await agent.post(url).attach('repository', Buffer.alloc(10485761), 'big.zip').expect(413);
});
it('checks expiry on reads and writes before TTL cleanup', async () => {
  await Snapshot.updateMany({}, { expiresAt: new Date(0) });
  await agent.get(id).expect(404);
  await agent.delete(id).expect(404);
  expect((await agent.get(url)).body.meta.total).toBe(0);
});
it('renews expired workspaces', async () => {
  await Workspace.updateMany({}, { expiresAt: new Date(0) });
  await agent.get(url).expect('X-Workspace-Renewed', 'true');
});
it('fails safely during a database outage', async () => {
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await agent.get(url).expect(503);
});
