import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppRole } from '../lib/masterRoles.js';

const router = Router();
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

router.get('/admin', requireAuth, requireRole(AppRole.ADMIN), async (_req, res) => {
  const [
    users,
    schools,
    events,
    experiments,
    quizzes,
    feedback,
    registrations,
    studentUsers,
    schoolUsers,
    studentGames,
    studentQuizzes,
    studentFeedback,
    schoolGames,
    schoolQuizzes,
    schoolFeedback,
    status,
    datewiseReports,
    games,
    buses,
    routes,
  ] = await Promise.all([
    prisma.user.count({ where: { Role: { name: { notIn: ['SUPER_ADMIN', 'REGIONAL_ADMIN'] } } } }),
    prisma.school.count(),
    prisma.event.count(),
    prisma.experiment.count({ where: { isActive: true } }),
    prisma.quizQuestion.count(),
    prisma.feedback.count(),
    prisma.eventRegistration.count(),
    prisma.user.count({ where: { accountType: 'STUDENT' } }),
    prisma.user.count({ where: { accountType: 'SCHOOL', Role: { name: { notIn: ['SUPER_ADMIN', 'REGIONAL_ADMIN'] } } } }),
    prisma.gameScore.count({ where: { User: { accountType: 'STUDENT' } } }),
    prisma.quizAttempt.count({ where: { User: { accountType: 'STUDENT' } } }),
    prisma.feedback.count({ where: { User: { accountType: 'STUDENT' } } }),
    prisma.gameScore.count({ where: { User: { accountType: 'SCHOOL' } } }),
    prisma.quizAttempt.count({ where: { User: { accountType: 'SCHOOL' } } }),
    prisma.feedback.count({ where: { User: { accountType: 'SCHOOL' } } }),
    prisma.event.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.datewiseReport.count(),
    prisma.game.count({ where: { isActive: true } }),
    prisma.bus.count(),
    prisma.route.count(),
  ]);

  res.json({
    users,
    schools,
    events,
    experiments,
    quizzes,
    feedback,
    registrations,
    games,
    buses,
    routes,
    datewiseReports,
    accountTypes: {
      students: studentUsers,
      schools: schoolUsers,
      activity: {
        students: { games: studentGames, quizzes: studentQuizzes, feedback: studentFeedback },
        schools: { games: schoolGames, quizzes: schoolQuizzes, feedback: schoolFeedback },
      },
    },
    eventStatus: status,
  });
});

router.get('/reports', requireAuth, requireRole(AppRole.ADMIN), async (_req, res) => {
  const [feedback, attempts, events] = await Promise.all([
    prisma.feedback.findMany({ select: { rating: true, createdAt: true } }),
    prisma.quizAttempt.findMany({ select: { score: true, maxScore: true, createdAt: true } }),
    prisma.event.findMany({ select: { status: true, createdAt: true } }),
  ]);
  const averageRating = feedback.length ? feedback.reduce((a, b) => a + b.rating, 0) / feedback.length : 0;
  const averageQuiz = attempts.length
    ? (attempts.reduce((a, b) => a + (b.maxScore ? b.score / b.maxScore : 0), 0) / attempts.length) * 100
    : 0;
  res.json({
    averageRating,
    averageQuiz,
    feedbackCount: feedback.length,
    quizAttempts: attempts.length,
    eventsByStatus: events.reduce<Record<string, number>>((a, e) => ((a[e.status] = (a[e.status] || 0) + 1), a), {}),
  });
});

export default router;
