import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { emitDataChanged } from '../services/socket.js';
import { feedbackFields, feedbackInput } from '../services/feedbackForm.js';
import { AppRole, formatAppEvent } from '../lib/masterRoles.js';

const router = Router();
router.use(requireAuth);

function formatFeedback(f: any) {
  const responses = (f.responses && typeof f.responses === 'object') ? (f.responses as Record<string, any>) : {};
  const respondentRole = responses.respondentRole || (f.userRole === 'SCIENCE_COMMUNICATOR' ? 'STAFF' : f.userRole === 'TEACHER' ? 'TEACHER' : 'STUDENT');
  return {
    ...responses,
    id: f.id,
    userId: f.userId,
    eventId: f.eventId,
    schoolId: f.schoolId,
    schoolName: f.School?.name || f.Event?.School?.name || responses.schoolName || null,
    respondentName: f.respondentName || f.User?.name || null,
    respondentRole,
    userRole: f.userRole,
    overallRating: f.rating,
    rating: f.rating,
    comments: f.comments,
    submittedAt: f.createdAt,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
    user: f.User ? { id: f.User.id, name: f.User.name, email: f.User.email, schoolName: f.User.School?.name || null } : undefined,
    event: f.Event ? formatAppEvent(f.Event) : null,
  };
}

router.get('/template', (_req, res) =>
  res.json({
    fields: feedbackFields,
    privacy: 'Please do not include student names, phone numbers or health details. Respondent type describes the questionnaire, not verified identity.',
  })
);

router.post('/', async (req: AuthRequest, res) => {
  const p = feedbackInput.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Please check your feedback fields.', issues: p.error.issues });
  const { rating, eventId, comments, respondentRole, ...extra } = p.data;
  let schoolId: string | null = req.auth!.schoolId || null;
  if (eventId) {
    const event = await prisma.event.findFirst({
      where: {
        id: eventId,
        ...(req.auth!.role === 'ADMIN' ? {} : { EventRegistration: { some: { userId: req.auth!.userId, status: 'APPROVED' } } }),
      },
      select: { id: true, schoolId: true },
    });
    if (!event) return res.status(403).json({ message: 'Choose an event approved for your account or send general feedback.' });
    schoolId = event.schoolId;
  }
  const userRole: RoleName = respondentRole === 'STAFF' ? RoleName.SCIENCE_COMMUNICATOR : respondentRole === 'TEACHER' ? RoleName.TEACHER : RoleName.STUDENT;
  const item = await prisma.feedback.create({
    data: {
      userId: req.auth!.userId,
      eventId: eventId || null,
      schoolId,
      userRole,
      rating,
      comments,
      responses: { respondentRole, ...extra },
    },
    include: {
      School: { select: { name: true } },
      Event: { include: { School: { include: { District: true, Region: { include: { State: true } } } } } },
    },
  });
  const out = formatFeedback(item);
  emitDataChanged('feedback', { id: out.id });
  res.status(201).json(out);
});

router.get('/my-feedback', async (req: AuthRequest, res) => {
  const items = await prisma.feedback.findMany({
    where: { userId: req.auth!.userId },
    orderBy: { createdAt: 'desc' },
    include: {
      School: { select: { name: true } },
      Event: { include: { School: { include: { District: true, Region: { include: { State: true } } } } } },
    },
  });
  res.json(items.map(formatFeedback));
});

router.get('/', requireRole(AppRole.ADMIN), async (_req, res) => {
  const items = await prisma.feedback.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      User: { select: { id: true, name: true, email: true, School: { select: { name: true } } } },
      School: { select: { name: true } },
      Event: { include: { School: { include: { District: true, Region: { include: { State: true } } } } } },
    },
  });
  res.json(items.map(formatFeedback));
});

export default router;
