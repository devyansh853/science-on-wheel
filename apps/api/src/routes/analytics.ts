import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.js';
import { allowedRoutes, startAnalytics } from '../services/activity.js';
import { AppRole } from '../lib/masterRoles.js';

const router = Router();
const windows = new Map<string, { count: number; start: number }>();
const limit: RequestHandler = (req, res, next) => {
  const now = Date.now();
  if (windows.size > 10000) for (const [key, value] of windows) if (now - value.start > 60_000) windows.delete(key);
  const key = req.ip || 'local';
  const value = windows.get(key);
  if (!value || now - value.start > 60_000) {
    if (windows.size >= 10000 && !value) return res.status(429).json({ message: 'Activity service is busy.' });
    windows.set(key, { start: now, count: 1 });
  } else if (++value.count > 600) return res.status(429).json({ message: 'Too many activity updates.' });
  next();
};

const pageSchema = z.object({ path: z.string().refine(p => allowedRoutes.has(p)), sessionId: z.string().regex(/^[a-zA-Z0-9_-]{16,80}$/) }).strict();
router.post('/page', limit, (req, res, next) => req.headers.authorization ? requireAuth(req, res, next) : next(), async (req: AuthRequest, res) => {
  const parsed = pageSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Only known page identifiers may be tracked.' });
  const { path, sessionId } = parsed.data;
  if (path.startsWith('/student') && (req.auth?.role !== 'USER' || req.auth?.accountType !== 'STUDENT')) return res.status(403).json({ message: 'Page is not available to this session.' });
  if ((path.startsWith('/user') && req.auth?.role !== 'USER') || (path.startsWith('/admin') && req.auth?.role !== 'ADMIN')) return res.status(403).json({ message: 'Page is not available to this session.' });
  await startAnalytics();
  const recent = await prisma.activityEvent.findFirst({ where: { sessionId, userId: req.auth?.userId ?? null, path, kind: 'PAGE_VIEW', createdAt: { gt: new Date(Date.now() - 2000) } } });
  if (!recent) await prisma.activityEvent.create({ data: { sessionId, path, kind: 'PAGE_VIEW', userId: req.auth?.userId ?? null } });
  res.status(204).end();
});

const beatSchema = z.object({ path: z.string().refine(p => allowedRoutes.has(p)), attemptId: z.string().max(100).nullable().optional() }).strict();
router.post('/heartbeat', limit, requireAuth, async (req: AuthRequest, res) => {
  const parsed = beatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid activity heartbeat.' });
  const { path, attemptId } = parsed.data;
  if (path.startsWith('/student') && (req.auth!.role !== 'USER' || req.auth!.accountType !== 'STUDENT')) return res.status(403).json({ message: 'Invalid page for this account.' });
  if ((path.startsWith('/admin') && req.auth!.role !== 'ADMIN') || (path.startsWith('/user') && req.auth!.role !== 'USER')) return res.status(403).json({ message: 'Invalid page for this role.' });
  const now = new Date();
  const playing = attemptId && (path === '/user/games' || path === '/student/games')
    ? await prisma.gameAttempt.findFirst({ where: { id: attemptId, userId: req.auth!.userId, submittedAt: null, expiresAt: { gt: now }, Game: { isActive: true } }, select: { id: true } })
    : null;
  await startAnalytics();
  await prisma.userPresence.upsert({
    where: { userId: req.auth!.userId },
    create: { userId: req.auth!.userId, path, lastSeenAt: now, playingAttemptId: playing?.id ?? null },
    update: { path, lastSeenAt: now, playingAttemptId: playing?.id ?? null },
  });
  res.status(204).end();
});

router.delete('/presence', requireAuth, async (req: AuthRequest, res) => {
  await prisma.userPresence.deleteMany({ where: { userId: req.auth!.userId } });
  res.status(204).end();
});

router.get('/live', requireAuth, requireRole(AppRole.ADMIN), async (_req, res) => {
  const now = new Date();
  const config = await startAnalytics();
  const online = await prisma.userPresence.findMany({
    where: { lastSeenAt: { gt: new Date(now.getTime() - 120_000) }, User: { status: 'ACTIVE' } },
    select: { userId: true, playingAttemptId: true },
  });
  const attempts = online.flatMap(p => p.playingAttemptId ? [p.playingAttemptId] : []);
  const playing = attempts.length
    ? await prisma.gameAttempt.count({
        where: { id: { in: attempts }, submittedAt: null, expiresAt: { gt: now }, Game: { isActive: true }, User: { status: 'ACTIVE' } },
      })
    : 0;
  res.setHeader('Cache-Control', 'no-store');
  res.json({ onlineUsers: online.length, playingUsers: playing, windowMinutes: 2, asOf: now.toISOString(), trackingStartedAt: config.startedAt.toISOString() });
});

export default router;
