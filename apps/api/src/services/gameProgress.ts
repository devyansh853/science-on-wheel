import { prisma } from '../lib/prisma.js';
import { evaluateGame, gameDefinitions, isPlayable } from './gameScience.js';

export const badges = [
  { id: 'first_play', name: 'Lab Explorer', icon: '🔍', description: 'Complete a verified experiment challenge.' },
  { id: 'score_80', name: 'High Scholar', icon: '⭐', description: 'Earn at least 80 on a verified challenge.' },
  { id: 'centurion', name: 'Precision Scientist', icon: '💯', description: 'Earn a perfect score.' },
  { id: 'level_5', name: 'Junior Scientist', icon: '🎓', description: 'Reach level 5.' },
  { id: 'level_10', name: 'Senior Researcher', icon: '🏆', description: 'Reach level 10.' },
];

export function earnedBadges(plays: number, best: number, level: number) {
  return badges
    .filter(b => ({ first_play: plays > 0, score_80: best >= 80, centurion: best === 100, level_5: level >= 5, level_10: level >= 10 })[b.id])
    .map(b => b.id);
}

export class GameError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function ensureGameCatalogue() {
  const activeSlugs = gameDefinitions.map(g => g.slug);
  await prisma.game.updateMany({
    where: { slug: { notIn: activeSlugs } },
    data: { isActive: false },
  });

  for (const g of gameDefinitions) {
    const experimentId = `game-experiment-${g.slug}`;
    const experiment = await prisma.experiment.upsert({
      where: { id: experimentId },
      update: {
        title: g.title,
        subject: g.subject,
        topic: g.title,
        description: g.description,
        learningInfo: g.learning,
        isActive: true,
      },
      create: {
        id: experimentId,
        title: g.title,
        subject: g.subject,
        topic: g.title,
        description: g.description,
        objective: `Investigate ${g.title.toLowerCase()} and explain the observed outcome.`,
        procedure: `${g.instructions}\nRun the linked interactive challenge, adjust one variable at a time, and compare your result with the target.`,
        materials: 'Browser-based illustrative model; no physical materials required.',
        learningInfo: g.learning,
        safetyInstructions: 'Digital activity only. Physical laboratory activities require teacher supervision.',
        durationMinutes: 10,
        riskLevel: 'LOW',
        isActive: true,
      },
    });

    await prisma.game.upsert({
      where: { slug: g.slug },
      update: {},
      create: {
        slug: g.slug,
        title: g.title,
        subject: g.subject,
        icon: g.icon,
        description: g.description,
        instructions: g.instructions,
        xpReward: 60,
        maxScore: 100,
        experimentId: experiment.id,
        defaultLinkInitialized: true,
        isActive: true,
      },
    });
  }
}

export async function submitGameAttempt(userId: string, gameId: string, attemptId: string, answers: unknown) {
  for (let retry = 0; ; retry++) {
    try {
      return await prisma.$transaction(async tx => {
        if (process.env.SOW_SQLITE_TEST !== '1') {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(903, hashtext(${userId}))`;
        }
        const now = new Date();
        const claimed = await tx.gameAttempt.updateMany({
          where: { id: attemptId, userId, gameId, submittedAt: null, expiresAt: { gt: now } },
          data: { submittedAt: now },
        });
        const attempt = await tx.gameAttempt.findFirst({ where: { id: attemptId, userId, gameId } });
        if (!attempt) throw new GameError(404, 'Attempt not found.');
        if (!claimed.count) {
          if (attempt.result) return JSON.parse(attempt.result);
          throw new GameError(410, 'This attempt expired. Start a new challenge.');
        }
        const game = await tx.game.findUnique({ where: { id: gameId }, include: { Experiment: true } });
        if (!game?.isActive || !game.Experiment?.isActive || !isPlayable(game.slug) || game.slug !== attempt.slug) {
          throw new GameError(409, 'This challenge is no longer available.');
        }
        let evaluation;
        try {
          evaluation = evaluateGame(attempt.slug, JSON.parse(attempt.challenge), answers);
        } catch {
          throw new GameError(400, 'Invalid experiment answers. Check the values and try again.');
        }
        const xpEarned = Math.round((evaluation.score / 100) * Math.max(0, Math.min(100, attempt.xpReward)));
        const record = await tx.gameScore.create({
          data: {
            userId,
            gameId,
            attemptId,
            score: evaluation.score,
            xpEarned,
            timeSpentSec: Math.max(0, Math.min(1800, Math.floor((now.getTime() - attempt.createdAt.getTime()) / 1000))),
          },
        });
        const stats = await tx.gameScore.aggregate({
          where: { userId, attemptId: { not: null } },
          _sum: { xpEarned: true },
          _max: { score: true },
          _count: true,
        });
        const totalXp = stats._sum.xpEarned || 0;
        const level = Math.floor(totalXp / 100) + 1;
        const ids = earnedBadges(stats._count, stats._max.score || 0, level);
        const prevLevel = Math.floor((totalXp - xpEarned) / 100) + 1;

        // Sync XP, level & badges to linked Master Student profile if present
        const linkedStudent = await tx.student.findFirst({ where: { userId } });
        let oldIds: string[] = [];
        if (linkedStudent) {
          const existingBadges = await tx.studentBadge.findMany({ where: { studentId: linkedStudent.id }, select: { badgeName: true } });
          oldIds = existingBadges.map(b => b.badgeName);
          await tx.student.update({
            where: { id: linkedStudent.id },
            data: { totalXp, level },
          });
          for (const b of badges.filter(b => ids.includes(b.id) && !oldIds.includes(b.id))) {
            await tx.studentBadge.create({ data: { studentId: linkedStudent.id, badgeName: b.id } });
          }
        }

        const result = {
          ...evaluation,
          scoreId: record.id,
          attemptId,
          xpEarned,
          totalXp,
          level,
          leveledUp: level > prevLevel,
          newBadges: badges.filter(b => ids.includes(b.id) && !oldIds.includes(b.id)),
        };
        await tx.gameAttempt.update({ where: { id: attemptId }, data: { result: JSON.stringify(result) } });
        return result;
      }, { maxWait: 5000, timeout: 10000 });
    } catch (error: any) {
      if (retry < 3 && (['P1008', 'P2028', 'P2034'].includes(error.code) || /SQLITE_BUSY|database is locked/i.test(error.message))) {
        await new Promise(resolve => setTimeout(resolve, 50 * (retry + 1)));
        continue;
      }
      throw error;
    }
  }
}
