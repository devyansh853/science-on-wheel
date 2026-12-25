import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { emitDataChanged } from '../services/socket.js';
import { AppRole } from '../lib/masterRoles.js';

const router = Router();
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

export function dayBounds(date: string, timeZone: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date.');
  const calendarDate = new Date(`${date}T00:00:00.000Z`);
  if (calendarDate.toISOString().slice(0, 10) !== date) throw new Error('Invalid date.');
  try { new Intl.DateTimeFormat('en-US', { timeZone }).format(); } catch { throw new Error('Invalid timezone.'); }
  const localMidnight = (value: string) => {
    const guess = new Date(`${value}T00:00:00.000Z`);
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
        .formatToParts(guess)
        .filter(p => p.type !== 'literal')
        .map(p => [p.type, Number(p.value)])
    );
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour % 24, parts.minute, parts.second);
    return new Date(guess.getTime() - (asUtc - guess.getTime()));
  };
  const start = localMidnight(date);
  const next = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + 1)).toISOString().slice(0, 10);
  return { start, end: localMidnight(next) };
}

function currentDateIn(timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function dailyLeaderboardEntries(attempts: Array<{ userId: string; score: number; total: number; createdAt: Date }>, currentUserId: string) {
  const byUser = new Map<string, { score: number; total: number; percentage: number; attempts: number; latest: Date }>();
  for (const attempt of attempts) {
    const percentage = attempt.total ? attempt.score / attempt.total : 0;
    const existing = byUser.get(attempt.userId);
    if (!existing || percentage > existing.percentage || (percentage === existing.percentage && attempt.createdAt < existing.latest)) {
      byUser.set(attempt.userId, { score: attempt.score, total: attempt.total, percentage, attempts: (existing?.attempts || 0) + 1, latest: attempt.createdAt });
    } else existing.attempts++;
  }
  const sorted = [...byUser.entries()].sort((a, b) => b[1].percentage - a[1].percentage || b[1].score - a[1].score || a[1].latest.getTime() - b[1].latest.getTime() || a[0].localeCompare(b[0]));
  return {
    currentUser: sorted.findIndex(([userId]) => userId === currentUserId) < 0 ? null : { rank: sorted.findIndex(([userId]) => userId === currentUserId) + 1 },
    entries: sorted.slice(0, 50).map(([userId, item], index) => ({
      rank: index + 1,
      label: userId === currentUserId ? 'You' : `Learner ${index + 1}`,
      score: item.score,
      total: item.total,
      percentage: Math.round(item.percentage * 100),
      attempts: item.attempts,
    })),
  };
}

const schema = z.object({
  subject: z.string().min(2).max(80).default('Physics'),
  experimentId: z.string().optional().nullable(),
  question: z.string().min(5),
  optionA: z.string().min(1),
  optionB: z.string().min(1),
  optionC: z.string().min(1),
  optionD: z.string().min(1),
  correctOption: z.number().int().min(0).max(3),
  explanation: z.string().optional(),
});

function formatQuizQuestion(q: any, includeAnswer: boolean) {
  const base = {
    id: q.id,
    quizId: q.quizId ?? null,
    subject: q.subject,
    experimentId: q.experimentId ?? null,
    question: q.questionText,
    optionA: q.options[0] || '',
    optionB: q.options[1] || '',
    optionC: q.options[2] || '',
    optionD: q.options[3] || '',
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
    experiment: q.Experiment ? { id: q.Experiment.id, name: q.Experiment.title, topic: q.Experiment.topic } : null,
  };
  return includeAnswer ? { ...base, correctOption: q.correctOption, explanation: q.explanation } : base;
}

type QuizSeed = [string, string, string, string, string, string, number, string];
const GENERAL_SCIENCE: QuizSeed[] = [
  ['Physics', 'Which force keeps planets in orbit around the Sun?', 'Magnetic force', 'Gravity', 'Friction', 'Buoyant force', 1, 'Gravity provides the centripetal pull that keeps planets in orbit.'],
  ['Physics', 'What is the SI unit of electric current?', 'Volt', 'Ohm', 'Ampere', 'Watt', 2, 'Electric current is measured in amperes (A).'],
  ['Chemistry', 'What is the pH of a neutral solution at room temperature?', '0', '5', '7', '14', 2, 'A neutral solution has equal hydrogen and hydroxide ion concentrations, giving pH 7.'],
  ['Chemistry', 'Which gas is released when an acid reacts with a carbonate?', 'Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen', 1, 'Acid-carbonate reactions release carbon dioxide gas.'],
  ['Zoology', 'Which organ pumps blood through the human body?', 'Lung', 'Kidney', 'Heart', 'Liver', 2, 'The heart is a muscular pump that circulates blood.'],
  ['Zoology', 'What is the basic structural unit of all living organisms?', 'Tissue', 'Cell', 'Organ', 'Nucleus', 1, 'The cell is the smallest unit capable of carrying out life processes.'],
  ['Botany', 'Which pigment gives most green plants their colour?', 'Haemoglobin', 'Chlorophyll', 'Melanin', 'Keratin', 1, 'Chlorophyll absorbs light energy for photosynthesis.'],
  ['Botany', 'Where does most photosynthesis take place in a plant cell?', 'Mitochondria', 'Ribosome', 'Chloroplast', 'Vacuole', 2, 'Chloroplasts contain chlorophyll and are the main site of photosynthesis.'],
  ['Mathematics', 'What is the value of π approximately?', '2.14', '3.14', '4.14', '1.34', 1, 'The ratio of a circle’s circumference to its diameter is approximately 3.14.'],
  ['Mathematics', 'What is the probability of getting heads when a fair coin is tossed once?', '0', '1/4', '1/2', '1', 2, 'There are two equally likely outcomes, so the probability is 1/2.'],
];

async function ensureQuizCoverage() {
  const generalCount = await prisma.quizQuestion.count({ where: { experimentId: null } });
  if (generalCount < GENERAL_SCIENCE.length) {
    await prisma.quizQuestion.createMany({
      data: GENERAL_SCIENCE.slice(generalCount).map(q => ({
        subject: q[0],
        questionText: q[1],
        options: [q[2], q[3], q[4], q[5]],
        correctOption: q[6],
        explanation: q[7],
      })),
    });
  }
}

export let cachedQuizzes: { data: any[]; timestamp: number } | null = null;
export function invalidateQuizCache() { cachedQuizzes = null; }
export { ensureQuizCoverage };

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  await ensureQuizCoverage();
  const isAdmin = req.auth!.role === 'ADMIN';
  if (!isAdmin && cachedQuizzes && Date.now() - cachedQuizzes.timestamp < 60000) {
    return res.json(cachedQuizzes.data);
  }
  const questions = await prisma.quizQuestion.findMany({
    where: isAdmin ? {} : { OR: [{ experimentId: null }, { Experiment: { isActive: true } }] },
    orderBy: { createdAt: 'asc' },
    include: { Experiment: { select: { id: true, title: true, topic: true } } },
  });
  const formatted = questions.map(q => formatQuizQuestion(q, isAdmin));
  if (!isAdmin) cachedQuizzes = { data: formatted, timestamp: Date.now() };
  res.json(formatted);
});

router.get('/history', requireAuth, async (req: AuthRequest, res) => {
  const attempts = await prisma.quizAttempt.findMany({
    where: { userId: req.auth!.userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, score: true, maxScore: true, accuracy: true, createdAt: true },
  });
  res.json({ attempts: attempts.map(a => ({ id: a.id, score: a.score, total: a.maxScore, accuracy: a.accuracy, createdAt: a.createdAt })) });
});

router.get('/leaderboard/daily', requireAuth, async (req: AuthRequest, res) => {
  const timeZone = typeof req.query.timezone === 'string' && req.query.timezone ? req.query.timezone : 'UTC';
  const date = typeof req.query.date === 'string' && req.query.date ? req.query.date : currentDateIn(timeZone);
  let bounds: { start: Date; end: Date };
  try { bounds = dayBounds(date, timeZone); } catch (error: any) { return res.status(400).json({ message: error.message }); }
  const attempts = await prisma.quizAttempt.findMany({
    where: {
      createdAt: { gte: bounds.start, lt: bounds.end },
      userId: { not: null },
      User: { status: 'ACTIVE', Role: { name: { notIn: ['SUPER_ADMIN', 'REGIONAL_ADMIN'] } } },
    },
    select: { userId: true, score: true, maxScore: true, createdAt: true },
  });
  res.json({
    date,
    timezone: timeZone,
    ...dailyLeaderboardEntries(
      attempts.filter(a => a.userId).map(a => ({ userId: a.userId!, score: a.score, total: a.maxScore, createdAt: a.createdAt })),
      req.auth!.userId
    ),
  });
});

router.post('/', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  cachedQuizzes = null;
  const p = schema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'A quiz question must contain exactly four answer options.', issues: p.error.issues });
  const d = p.data;
  const item = await prisma.quizQuestion.create({
    data: {
      subject: d.subject,
      experimentId: d.experimentId || null,
      questionText: d.question,
      options: [d.optionA, d.optionB, d.optionC, d.optionD],
      correctOption: d.correctOption,
      explanation: d.explanation || null,
    },
    include: { Experiment: { select: { id: true, title: true, topic: true } } },
  });
  const out = formatQuizQuestion(item, true);
  emitDataChanged('quizzes', out);
  res.status(201).json(out);
});

router.put('/:id', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  cachedQuizzes = null;
  const id = req.params.id as string;
  const p = schema.partial().safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid quiz data.' });
  const existing = await prisma.quizQuestion.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ message: 'Question not found.' });
  const d = p.data;
  const options = [
    d.optionA ?? existing.options[0] ?? '',
    d.optionB ?? existing.options[1] ?? '',
    d.optionC ?? existing.options[2] ?? '',
    d.optionD ?? existing.options[3] ?? '',
  ];
  const item = await prisma.quizQuestion.update({
    where: { id },
    data: {
      ...(d.subject !== undefined ? { subject: d.subject } : {}),
      ...(d.experimentId !== undefined ? { experimentId: d.experimentId } : {}),
      ...(d.question !== undefined ? { questionText: d.question } : {}),
      options,
      ...(d.correctOption !== undefined ? { correctOption: d.correctOption } : {}),
      ...(d.explanation !== undefined ? { explanation: d.explanation } : {}),
    },
    include: { Experiment: { select: { id: true, title: true, topic: true } } },
  });
  const out = formatQuizQuestion(item, true);
  emitDataChanged('quizzes', out);
  res.json(out);
});

router.delete('/:id', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  cachedQuizzes = null;
  const id = req.params.id as string;
  await prisma.quizQuestion.delete({ where: { id } });
  emitDataChanged('quizzes', { id });
  res.status(204).send();
});

router.post('/attempt', requireAuth, async (req: AuthRequest, res) => {
  await ensureQuizCoverage();
  const answers = z.record(z.string(), z.number().int().min(0).max(3)).safeParse(req.body?.answers);
  if (!answers.success) return res.status(400).json({ message: 'Invalid answers.' });
  const ids = Object.keys(answers.data);
  if (!ids.length || ids.length > 10) return res.status(400).json({ message: 'Submit between 1 and 10 answers.' });
  const questions = await prisma.quizQuestion.findMany({
    where: { id: { in: ids }, OR: [{ experimentId: null }, { Experiment: { isActive: true } }] },
    include: { Experiment: { select: { id: true, title: true, topic: true } } },
  });
  if (questions.length !== ids.length) return res.status(400).json({ message: 'Some questions are no longer available.' });
  let score = 0;
  for (const q of questions) {
    if (answers.data[q.id] === q.correctOption) score++;
  }
  const linkedStudent = await prisma.student.findFirst({ where: { userId: req.auth!.userId }, select: { id: true } });
  const attempt = await prisma.$transaction(async tx => {
    const saved = await tx.quizAttempt.create({
      data: {
        userId: req.auth!.userId,
        studentId: linkedStudent?.id || null,
        score,
        maxScore: questions.length,
        accuracy: questions.length ? Math.round((score / questions.length) * 10000) / 100 : 0,
      },
    });
    await tx.announcement.create({
      data: {
        createdById: req.auth!.userId,
        title: 'Knowledge check recorded',
        content: `Your latest science quiz scored ${score}/${questions.length}. Review the explanations and plan your next practice.`,
        kind: 'QUIZ_RESULT',
        targetRoles: [],
        MessageDelivery: { create: { userId: req.auth!.userId } },
      },
    });
    return saved;
  });
  emitDataChanged('quizzes', attempt);
  res.json({
    score,
    total: questions.length,
    attemptId: attempt.id,
    questions: ids.map(qid => {
      const q = questions.find(item => item.id === qid);
      return q ? formatQuizQuestion(q, true) : null;
    }),
  });
});

export default router;
