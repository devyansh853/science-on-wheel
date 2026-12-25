import { Router, RequestHandler } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { emitDataChanged } from '../services/socket.js';
import { createChallenge, gameDefinitions, isPlayable, publicChallenge } from '../services/gameScience.js';
import { badges, earnedBadges, ensureGameCatalogue, GameError, submitGameAttempt } from '../services/gameProgress.js';
import { AppRole } from '../lib/masterRoles.js';

const router = Router();
const route = (handler: RequestHandler): RequestHandler => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch((error: any) => {
    if (error instanceof GameError) return res.status(error.status).json({ message: error.message });
    if (error instanceof z.ZodError) return res.status(400).json({ message: 'Invalid request.', issues: error.issues });
    if (error.code === 'P2025') return res.status(404).json({ message: 'Game not found.' });
    if (error.code === 'P2002') return res.status(409).json({ message: 'This slug is already in use.' });
    next(error);
  });
};

let catalogueEnsured = false;
router.use(requireAuth);

let cachedGameData: { games: any[]; allStats: any[]; expiresAt: number; role: AppRole } | null = null;
const userProfileCache = new Map<string, { data: any; expiresAt: number }>();
let leaderboardCache: { data: any; expiresAt: number } | null = null;

export function invalidateGamesCache(userId?: string) {
  cachedGameData = null;
  leaderboardCache = null;
  if (userId) userProfileCache.delete(userId);
  else userProfileCache.clear();
}

router.get('/', route(async (req: AuthRequest, res) => {
  if (!catalogueEnsured) {
    catalogueEnsured = true;
    try { await ensureGameCatalogue(); } catch (e) { catalogueEnsured = false; console.error('Failed to ensure game catalogue:', e); }
  }
  const now = Date.now();
  const role = req.auth!.role;
  let games: any[];
  let allStats: any[];

  if (cachedGameData && cachedGameData.role === role && cachedGameData.expiresAt > now) {
    games = cachedGameData.games;
    allStats = cachedGameData.allStats;
  } else {
    const [fetchedGames, fetchedStats] = await Promise.all([
      prisma.game.findMany({
        where: role === 'ADMIN' ? {} : { isActive: true },
        include: {
          Experiment: { select: { id: true, title: true, subject: true, isActive: true } },
          _count: { select: { GameScore: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.gameScore.groupBy({
        by: ['gameId'],
        where: { attemptId: { not: null } },
        _avg: { score: true },
        _count: true,
      }),
    ]);
    games = fetchedGames;
    allStats = fetchedStats;
    cachedGameData = { games, allStats, expiresAt: now + 30000, role };
  }

  const myStats = await prisma.gameScore.groupBy({
    by: ['gameId'],
    where: { attemptId: { not: null }, userId: req.auth!.userId },
    _max: { score: true },
    _count: true,
  });

  const allMap = new Map(allStats.map(s => [s.gameId, s]));
  const myMap = new Map(myStats.map(s => [s.gameId, s]));

  const result = games.map(game => {
    const mine = myMap.get(game.id);
    const all = allMap.get(game.id);
    const definition = gameDefinitions.find(g => g.slug === game.slug);
    const exp = game.Experiment ? { id: game.Experiment.id, name: game.Experiment.title, subject: game.Experiment.subject, isActive: game.Experiment.isActive } : null;
    return {
      ...game,
      experiment: exp,
      _count: { scores: game._count?.GameScore ?? 0 },
      playable: Boolean(definition && game.isActive && exp?.isActive),
      modelDescription: definition?.description,
      modelInstructions: definition?.instructions,
      modelLimits: definition?.learning,
      labMaterials: definition?.materials,
      labSetup: definition?.setup,
      labSafety: definition?.safety,
      labSteps: definition?.steps,
      labUnits: definition?.units,
      userBestScore: mine?._max?.score ?? null,
      userPlayCount: mine?._count ?? 0,
      averageScore: all?._avg?.score ?? null,
      verifiedPlayCount: all?._count ?? 0,
    };
  });

  res.json(result);
}));

router.get('/user-profile', route(async (req: AuthRequest, res) => {
  const userId = req.auth!.userId;
  const now = Date.now();
  const cached = userProfileCache.get(userId);
  if (cached && cached.expiresAt > now) return res.json(cached.data);

  const where = { userId, attemptId: { not: null } };
  const [stats, recentScores] = await Promise.all([
    prisma.gameScore.aggregate({ where, _sum: { xpEarned: true }, _max: { score: true }, _count: true }),
    prisma.gameScore.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { Game: { select: { title: true, icon: true, subject: true } } },
    }),
  ]);
  const totalXp = stats._sum.xpEarned || 0;
  const level = Math.floor(totalXp / 100) + 1;
  const days = [...new Set(recentScores.map(s => s.createdAt.toISOString().slice(0, 10)))].sort().reverse();
  let streak = 0;
  const cursor = new Date();
  for (const day of days) {
    const expected = cursor.toISOString().slice(0, 10);
    if (day !== expected && streak === 0) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      if (day !== cursor.toISOString().slice(0, 10)) break;
    } else if (day !== expected) break;
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  const ids = earnedBadges(stats._count, stats._max.score || 0, level);
  const formattedRecent = recentScores.map(s => ({ ...s, game: s.Game }));
  const data = { totalXp, level, gamesPlayed: stats._count, streakDays: streak, badges: badges.map(b => ({ ...b, unlocked: ids.includes(b.id) })), recentScores: formattedRecent };
  userProfileCache.set(userId, { data, expiresAt: now + 30000 });
  res.json(data);
}));

router.get('/leaderboard', route(async (_req, res) => {
  const now = Date.now();
  if (leaderboardCache && leaderboardCache.expiresAt > now) return res.json(leaderboardCache.data);

  const groups = await prisma.gameScore.groupBy({
    by: ['userId'],
    where: {
      attemptId: { not: null },
      User: { status: 'ACTIVE', Role: { name: { notIn: ['SUPER_ADMIN', 'REGIONAL_ADMIN'] } } },
    },
    _sum: { xpEarned: true },
    _max: { score: true },
    _count: true,
    orderBy: [{ _sum: { xpEarned: 'desc' } }, { userId: 'asc' }],
    take: 20,
  });
  const result = groups.map((g, i) => {
    const totalXp = g._sum.xpEarned || 0;
    const level = Math.floor(totalXp / 100) + 1;
    return { rank: i + 1, name: `Scientist ${i + 1}`, totalXp, level, badgesCount: earnedBadges(g._count, g._max.score || 0, level).length };
  });
  leaderboardCache = { data: result, expiresAt: now + 60000 };
  res.json(result);
}));

router.post('/:id/attempts', route(async (req: AuthRequest, res) => {
  const game = await prisma.game.findUnique({ where: { id: req.params.id as string }, include: { Experiment: true } });
  if (!game) throw new GameError(404, 'Game not found.');
  if (!game.isActive || !isPlayable(game.slug) || !game.Experiment?.isActive) throw new GameError(409, 'This game is not available to play.');
  const challenge = createChallenge(game.slug);
  const attempt = await prisma.gameAttempt.create({
    data: {
      userId: req.auth!.userId,
      gameId: game.id,
      slug: game.slug,
      challenge: JSON.stringify(challenge),
      xpReward: Math.max(0, Math.min(100, game.xpReward)),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });
  res.status(201).json({ id: attempt.id, gameId: game.id, challenge: publicChallenge(challenge), expiresAt: attempt.expiresAt, xpReward: attempt.xpReward });
}));

router.post('/:id/submit', route(async (req: AuthRequest, res) => {
  const data = z.object({ attemptId: z.string().min(1), answers: z.record(z.string(), z.unknown()) }).strict().parse(req.body);
  const result = await submitGameAttempt(req.auth!.userId, req.params.id as string, data.attemptId, data.answers);
  invalidateGamesCache(req.auth!.userId);
  emitDataChanged('games', { id: result.scoreId });
  res.json(result);
}));

const gameSchema = z.object({
  title: z.string().min(3),
  slug: z.string().min(3),
  subject: z.string().default('Physics'),
  experimentId: z.string().nullable().optional(),
  description: z.string().min(5),
  instructions: z.string().min(5),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Easy'),
  maxScore: z.literal(100).default(100),
  xpReward: z.number().int().min(0).max(100).default(50),
  icon: z.string().default('🎮'),
  isActive: z.boolean().default(true),
});

router.post('/', requireRole(AppRole.ADMIN), route(async (req, res) => {
  const data = gameSchema.parse(req.body);
  const game = await prisma.game.create({ data: { ...data, defaultLinkInitialized: true } });
  invalidateGamesCache();
  emitDataChanged('games', game);
  res.status(201).json(game);
}));

router.put('/:id', requireRole(AppRole.ADMIN), route(async (req, res) => {
  const data = gameSchema.partial().parse(req.body);
  const game = await prisma.game.update({
    where: { id: req.params.id as string },
    data: { ...data, ...('experimentId' in data ? { defaultLinkInitialized: true } : {}) },
  });
  invalidateGamesCache();
  emitDataChanged('games', game);
  res.json(game);
}));

router.post('/:id/toggle', requireRole(AppRole.ADMIN), route(async (req, res) => {
  const game = await prisma.game.findUnique({ where: { id: req.params.id as string } });
  if (!game) throw new GameError(404, 'Game not found.');
  const updated = await prisma.game.update({ where: { id: game.id }, data: { isActive: !game.isActive } });
  invalidateGamesCache();
  emitDataChanged('games', updated);
  res.json(updated);
}));

router.delete('/:id', requireRole(AppRole.ADMIN), route(async (req, res) => {
  const existing = await prisma.game.findUnique({ where: { id: req.params.id as string }, include: { _count: { select: { GameScore: true } } } });
  if (!existing) throw new GameError(404, 'Game not found.');
  if (isPlayable(existing.slug) || existing._count.GameScore > 0) {
    throw new GameError(409, 'Deactivate this game instead. Built-in challenges and recorded results are preserved for player progress and reports.');
  }
  await prisma.game.delete({ where: { id: req.params.id as string } });
  invalidateGamesCache();
  emitDataChanged('games', { id: req.params.id });
  res.status(204).send();
}));

export default router;
