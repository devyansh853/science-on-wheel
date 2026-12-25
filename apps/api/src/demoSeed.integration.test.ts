import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { once } from 'node:events';

test('explicit demo seed exposes completed options and issues all certificate types without override', async () => {
  assert.equal(process.env.SOW_SQLITE_TEST, '1', 'Run through npm run test:features; never use a real database.');
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  const dir = await mkdtemp(join(tmpdir(), 'sow-demo-seed-'));
  process.env.DATABASE_URL = `file:${join(dir, 'isolated.db').replaceAll('\\', '/')}`;
  const env = { ...process.env, NODE_ENV: 'development', DEMO_SEED: 'true' };
  const seed = (overrides = {}) => spawnSync(process.execPath, [resolve(root, 'scripts/seed-demo.mjs')], { cwd: root, env: { ...env, ...overrides }, encoding: 'utf8' });
  const { prisma } = await import('./lib/prisma.js');
  let server: ReturnType<import('express').Express['listen']> | undefined;
  try {
    execFileSync(process.execPath, [resolve(root, 'node_modules/prisma/build/index.js'), 'db', 'push', '--schema', resolve(root, '.cache/schema.test.prisma'), '--skip-generate'], { env, stdio: 'pipe' });
    assert.notEqual(seed({ NODE_ENV: 'production' }).status, 0);
    assert.notEqual(seed({ DEMO_SEED: 'false' }).status, 0);
    // A catalog-only database is also non-empty, even with zero users.
    const existing = await prisma.experiment.create({ data: { name: 'Existing catalog entry', subject: 'Physics', topic: 'Testing', description: 'Testing entry', objective: 'Test the seed guard.', procedure: 'No procedure.', materials: 'None.', learningInfo: 'None.' } });
    const refused = seed();
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /database is not empty/);
    assert.equal(await prisma.user.count(), 0);
    await prisma.experiment.delete({ where: { id: existing.id } });
    const result = seed();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /24 participant profiles/);
    assert.notEqual(seed().status, 0, 'second seed must refuse existing records');

    const { createApp } = await import('./app.js');
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}/api`;
    async function call(path: string, token = '', body?: unknown) {
      const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: response.status, data: await response.json() as any };
    }
    const login = await call('/auth/login', '', { username: 'demo-1', password: 'ScienceDemo2026!' });
    assert.equal(login.status, 200);
    const overview = await call('/engagement/overview', login.data.token);
    assert.equal(overview.status, 200);
    assert.equal(overview.data.events.filter((event: any) => event.status === 'COMPLETED').length, 10);
    assert.equal(overview.data.participants.length, 24);
    const attendance = await prisma.attendance.findMany({ where: { status: 'PRESENT', event: { status: 'COMPLETED' } }, include: { participant: { include: { submissions: true } } } });
    const used = new Set<string>();
    for (const type of ['TOP_STUDENT', 'TEACHER_VOLUNTEER', 'SCHOOL_PARTICIPATION']) {
      const record = attendance.find(row => !used.has(`${row.eventId}:${row.participantId}`) && (type === 'TEACHER_VOLUNTEER' ? row.participant.kind === 'TEACHER' : type === 'TOP_STUDENT' ? row.participant.kind === 'STUDENT' && row.participant.submissions.some(sub => sub.score !== null && sub.reviewedAt !== null) : true));
      assert.ok(record, `seed must provide eligibility for ${type}`);
      used.add(`${record.eventId}:${record.participantId}`);
      const issued = await call('/engagement/certificates', login.data.token, { eventId: record.eventId, participantId: record.participantId, type, title: `Demo ${type}` });
      assert.equal(issued.status, 200, JSON.stringify(issued.data));
      assert.equal(issued.data.type, type);
    }
  } finally {
    server?.close(); server?.closeAllConnections();
    await prisma.$disconnect();
    await rm(dir, { recursive: true, force: true });
  }
});
