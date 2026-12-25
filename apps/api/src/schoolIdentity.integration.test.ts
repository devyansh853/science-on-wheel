import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import bcrypt from 'bcryptjs';

test('stable school identity survives rename and isolates same-named schools', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sow-school-identity-'));
  const root = fileURLToPath(new URL('../../../', import.meta.url));
  process.env.DATABASE_URL = `file:${join(dir, 'test.db').replaceAll('\\', '/')}`;
  process.env.JWT_SECRET = 'school-identity-test-secret-32-characters-min'; process.env.SOW_SQLITE_TEST = '1';
  execFileSync(process.execPath, [resolve(root, 'node_modules/prisma/build/index.js'), 'db', 'push', '--schema', resolve(root, '.cache/schema.test.prisma'), '--skip-generate'], { env: process.env, stdio: 'pipe' });
  const { prisma } = await import('./lib/prisma.js'); const { createApp } = await import('./app.js');
  const { ensureSchoolForUser } = await import('./services/schoolIdentity.js');
  const server = createApp().listen(0, '127.0.0.1'); await once(server, 'listening'); const address = server.address(); assert.ok(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}/api`;
  const request = async (path: string, token = '', body?: unknown, method = body === undefined ? 'GET' : 'POST') => { const r = await fetch(`${origin}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); return { status: r.status, data: await r.json() }; };
  try {
    const passwordHash = await bcrypt.hash('password', 4);
    const admin = await prisma.user.create({ data: { username: 'identity-admin', email: 'identity-admin@example.invalid', name: 'Admin', passwordHash, role: 'ADMIN' } });
    const a = await prisma.user.create({ data: { username: 'school-a', email: 'identity-a@example.invalid', name: 'A', passwordHash, schoolName: 'Same Name School', district: 'Nagpur', state: 'MH', udiseCode: 'UDISE-A' } });
    const b = await prisma.user.create({ data: { username: 'school-b', email: 'identity-b@example.invalid', name: 'B', passwordHash, schoolName: 'Same Name School', district: 'Nagpur', state: 'MH', udiseCode: 'UDISE-B' } });
    const aSchool = await ensureSchoolForUser(a.id); const bSchool = await ensureSchoolForUser(b.id); assert.notEqual(aSchool, bSchool);
    await prisma.event.create({ data: { title: 'A event', schoolName: 'Same Name School', schoolId: aSchool, status: 'CONFIRMED' } });
    await prisma.event.create({ data: { title: 'B event', schoolName: 'Same Name School', schoolId: bSchool, status: 'CONFIRMED' } });
    await prisma.user.update({ where: { id: a.id }, data: { schoolName: 'Renamed School' } });
    const login = async (username: string) => (await request('/auth/login', '', { username, password: 'password' })).data.token as string;
    const aEvents = await request('/events', await login('school-a')); const bEvents = await request('/events', await login('school-b'));
    assert.deepEqual(aEvents.data.map((e: any) => e.title), ['A event']);
    assert.deepEqual(bEvents.data.map((e: any) => e.title), ['B event']);
    assert.equal((await request('/events', await login('identity-admin'))).data.length, 2);
    assert.equal((await prisma.user.findUnique({ where: { id: a.id }, select: { schoolId: true } }))?.schoolId, aSchool);
    void admin;
  } finally { server.close(); server.closeAllConnections(); await prisma.$disconnect(); await rm(dir, { recursive: true, force: true }); }
});
