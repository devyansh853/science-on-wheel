import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';

export const publicRoutes = ['/', '/login', '/login/user', '/login/student', '/login/admin', '/register', '/register/student'];
export const studentRoutes = ['/student', '/student/games', '/student/quiz', '/student/experiments'];
export const schoolRoutes = ['/user', ...['school-registration','coordinators','info','events','visits','status','experiments','games','quiz','feedback','profile'].map(p => `/user/${p}`)];
export const adminRoutes = ['/admin', ...['users','experiments','games','events','quizzes','feedback','reports'].map(p => `/admin/${p}`)];
export const allowedRoutes = new Set([...publicRoutes, ...schoolRoutes, ...studentRoutes, ...adminRoutes]);
for (const path of ['/user/education','/user/engagement','/admin/education','/admin/engagement','/admin/insights','/verify']) allowedRoutes.add(path);

const TRACKING_CONFIG_KEY = 'analytics.startedAt';

export function sessionId(value: unknown) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(value) ? value : randomUUID();
}

export async function startAnalytics() {
  const existing = await prisma.systemConfig.findUnique({ where: { key: TRACKING_CONFIG_KEY } });
  if (existing) {
    const parsed = new Date(existing.value);
    return { id: existing.id, startedAt: Number.isNaN(parsed.getTime()) ? existing.updatedAt : parsed };
  }
  const now = new Date();
  const created = await prisma.systemConfig.upsert({
    where: { key: TRACKING_CONFIG_KEY },
    create: {
      key: TRACKING_CONFIG_KEY,
      value: now.toISOString(),
      description: 'Timestamp when Science On Wheels analytics tracking started',
    },
    update: {},
  });
  return { id: created.id, startedAt: new Date(created.value) };
}

export async function recordLogin(userId: string, browserSession: unknown) {
  await startAnalytics();
  const now = new Date();
  await Promise.all([
    prisma.user.update({ where: { id: userId }, data: { lastLoginAt: now } }).catch(() => {}),
    prisma.activityEvent.create({ data: { userId, sessionId: sessionId(browserSession), kind: 'LOGIN' } }),
  ]);
}
