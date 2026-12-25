import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { emitDataChanged } from '../services/socket.js';
import { invalidateQuizCache } from './quizzes.js';
import { AppRole, formatAppExperiment } from '../lib/masterRoles.js';

const router = Router();
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

const schema = z.object({
  subject: z.string().min(2).max(80).default('Physics'),
  classRange: z.string().max(100).nullable().optional(),
  name: z.string().min(2),
  topic: z.string().min(2),
  description: z.string().min(5),
  objective: z.string().min(5),
  procedure: z.string().min(5),
  materials: z.string().min(2),
  learningInfo: z.string().min(5),
  safety: z.string().optional().nullable(),
  durationMins: z.number().int().positive().optional().nullable(),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  isActive: z.boolean().optional(),
});

let cachedExperiments: { data: any[]; timestamp: number } | null = null;
export function invalidateExperimentsCache() {
  cachedExperiments = null;
}

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const isAdmin = req.auth?.role === 'ADMIN';
  if (!isAdmin && cachedExperiments && Date.now() - cachedExperiments.timestamp < 60000) {
    return res.json(cachedExperiments.data);
  }
  const rows = await prisma.experiment.findMany({
    where: isAdmin ? {} : { isActive: true },
    orderBy: [{ subject: 'asc' }, { title: 'asc' }],
  });
  const data = rows.map(formatAppExperiment);
  if (!isAdmin) cachedExperiments = { data, timestamp: Date.now() };
  res.json(data);
});

router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const item = await prisma.experiment.findUnique({ where: { id }, include: { QuizQuestion: true } });
  if (!item || (!item.isActive && req.auth!.role !== 'ADMIN')) {
    return res.status(404).json({ message: 'Experiment not found.' });
  }
  const formatted = formatAppExperiment(item);
  const quizQuestions = item.QuizQuestion.map(q => {
    const base = {
      id: q.id,
      subject: q.subject,
      experimentId: q.experimentId,
      question: q.questionText,
      optionA: q.options[0] || '',
      optionB: q.options[1] || '',
      optionC: q.options[2] || '',
      optionD: q.options[3] || '',
      createdAt: q.createdAt,
      updatedAt: q.updatedAt,
    };
    return req.auth!.role === 'ADMIN'
      ? { ...base, correctOption: q.correctOption, explanation: q.explanation }
      : base;
  });
  res.json({ ...formatted, quizQuestions });
});

router.post('/', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  cachedExperiments = null;
  invalidateQuizCache();
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid experiment data.', issues: parsed.error.issues });
  const d = parsed.data;
  const item = await prisma.experiment.create({
    data: {
      title: d.name,
      subject: d.subject,
      topic: d.topic,
      targetGradeRange: d.classRange ?? null,
      description: d.description,
      objective: d.objective,
      procedure: d.procedure,
      materials: d.materials,
      learningInfo: d.learningInfo,
      safetyInstructions: d.safety ?? null,
      durationMinutes: d.durationMins ?? null,
      riskLevel: d.riskLevel ?? 'LOW',
      isActive: d.isActive ?? true,
    },
  });
  const out = formatAppExperiment(item);
  emitDataChanged('experiments', out);
  res.status(201).json(out);
});

router.put('/:id', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  cachedExperiments = null;
  invalidateQuizCache();
  const id = req.params.id as string;
  const parsed = schema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid experiment data.', issues: parsed.error.issues });
  const d = parsed.data;
  const item = await prisma.experiment.update({
    where: { id },
    data: {
      ...(d.name !== undefined ? { title: d.name } : {}),
      ...(d.subject !== undefined ? { subject: d.subject } : {}),
      ...(d.topic !== undefined ? { topic: d.topic } : {}),
      ...(d.classRange !== undefined ? { targetGradeRange: d.classRange } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.objective !== undefined ? { objective: d.objective } : {}),
      ...(d.procedure !== undefined ? { procedure: d.procedure } : {}),
      ...(d.materials !== undefined ? { materials: d.materials } : {}),
      ...(d.learningInfo !== undefined ? { learningInfo: d.learningInfo } : {}),
      ...(d.safety !== undefined ? { safetyInstructions: d.safety } : {}),
      ...(d.durationMins !== undefined ? { durationMinutes: d.durationMins } : {}),
      ...(d.riskLevel !== undefined ? { riskLevel: d.riskLevel } : {}),
      ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
    },
  });
  const out = formatAppExperiment(item);
  emitDataChanged('experiments', out);
  res.json(out);
});

router.delete('/:id', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  cachedExperiments = null;
  invalidateQuizCache();
  const id = req.params.id as string;
  await prisma.experiment.update({ where: { id }, data: { isActive: false } });
  emitDataChanged('experiments', { id });
  res.status(204).send();
});

export default router;
