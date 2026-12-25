import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import router from '../routes/insights.js';

// HTTP contract test with an explicitly in-memory persistence adapter. No database is opened.
test('insights HTTP enforces ADMIN, validates periods and round-trips saved exports', async t => {
  const snapshots: any[] = [];
  // Prisma delegates are proxies without normal method descriptors, so restore assignments explicitly.
  const restores: (() => void)[] = [];
  const stub = (model: any, key: string, implementation: (...args: any[]) => any) => { const original = model[key]; model[key] = implementation; restores.push(() => { model[key] = original; }); };
  t.after(() => restores.reverse().forEach(restore => restore()));
  stub(prisma.user, 'findUnique', async ({ where }: any) => ({ id: where.id, role: where.id === 'admin' ? 'ADMIN' : 'USER', isActive: true }));
  for (const model of [prisma.user, prisma.gameScore, prisma.quizAttempt, prisma.feedback, prisma.activityEvent, prisma.event, prisma.experiment, prisma.assignmentSubmission, prisma.participant, prisma.attendance, prisma.experimentSession]) stub(model, 'findMany', async () => []);
  stub(prisma.participant, 'groupBy', async () => []);
  stub(prisma.event, 'count', async () => 0);
  stub(prisma.analyticsConfig, 'findUnique', async () => null);
  for (const model of [prisma.user, prisma.gameScore, prisma.quizAttempt, prisma.feedback, prisma.activityEvent, prisma.event, prisma.experiment]) stub(model, 'aggregate', async () => ({ _min: { createdAt: null } }));
  stub(prisma.reportSnapshot, 'create', async ({ data }: any) => { const saved = { ...structuredClone(data), id: `snapshot-${snapshots.length}` }; snapshots.push(saved); return saved; });
  stub(prisma.reportSnapshot, 'findMany', async () => snapshots.map(({ data, ...metadata }) => metadata));
  stub(prisma.reportSnapshot, 'findFirst', async ({ where }: any) => snapshots.find(s => s.id === where.id && where.kind.in.includes(s.kind)) || null);
  const app = express(); app.use(express.json()); app.use('/api/insights', router);
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  const secret = process.env.JWT_SECRET || 'development-secret-change-me';
  const admin = jwt.sign({ userId: 'admin' }, secret), user = jwt.sign({ userId: 'learner' }, secret);
  const request = (path: string, token = '', body?: unknown) => fetch(`http://127.0.0.1:${address.port}/api/insights${path}`, { method: body ? 'POST' : 'GET', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    for (const path of ['', '/reports', '/reports/unknown', '/reports/unknown/download']) {
      assert.equal((await request(path)).status, 401); assert.equal((await request(path, user)).status, 403);
    }
    assert.equal((await request('/reports', user, { period: 'DAILY', date: '2024-02-29' })).status, 403);
    assert.equal((await request('?month=bad', admin)).status, 400);
    assert.equal((await request('/reports', admin, { period: 'DAILY', date: '2023-02-29' })).status, 400);
    assert.equal((await request('/reports', admin, { period: 'MONTHLY', month: '2024-02' })).status, 400);
    const preview = await request('', admin); assert.equal(preview.status, 200);
    const empty = await preview.json(); assert.equal(empty.education.metrics.uniquePresentParticipants, 0); assert.equal(empty.forecast.estimate, null); assert.deepEqual(empty.plans, []);
    for (const input of [{ period: 'DAILY', date: '2024-02-29' }, { period: 'ANNUAL', year: '2024' }]) {
      const response = await request('/reports', admin, input); assert.equal(response.status, 201);
      const snapshot = await response.json(); assert.equal(snapshot.kind, `ON_DEMAND_${input.period}`); assert.ok(snapshot.data.education); assert.equal(snapshot.data.metrics.gameAttempts, 0);
      const reread = await request(`/reports/${snapshot.id}`, admin); assert.deepEqual(await reread.json(), snapshot);
      assert.match(reread.headers.get('cache-control')!, /no-store/);
      const csv = await request(`/reports/${snapshot.id}/download?format=csv`, admin); assert.equal(csv.status, 200); assert.match(await csv.text(), /paired-outcome/); assert.match(csv.headers.get('content-disposition')!, /attachment/);
      const json = await request(`/reports/${snapshot.id}/download?format=json`, admin); assert.deepEqual(await json.json(), snapshot);
    }
    assert.equal((await (await request('/reports', admin)).json()).reports.length, 2);
    assert.equal((await request('/reports/unknown', admin)).status, 404);
    assert.equal((await request('/reports/unknown/download?format=html', admin)).status, 400);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
