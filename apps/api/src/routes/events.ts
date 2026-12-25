import { Router } from 'express';
import { z } from 'zod';
import { EventStatus, RegistrationStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole, requireSchoolAccount } from '../middleware/auth.js';
import { emitDataChanged } from '../services/socket.js';
import { ensureSchoolForEvent, ensureSchoolForUser } from '../services/schoolIdentity.js';
import { AppRole, formatAppEvent } from '../lib/masterRoles.js';

const router = Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

const eventSchema = z.object({
  title: z.string().trim().min(2).max(180),
  schoolName: z.string().trim().min(2).max(180),
  schoolId: z.string().optional(),
  udiseCode: z.string().optional(),
  district: z.string().max(120).optional(),
  state: z.string().max(120).optional(),
  busId: z.string().optional().nullable(),
  scheduledDate: z.string().datetime().nullable().optional(),
  expectedArrival: z.string().max(100).optional(),
  endTime: z.string().max(100).optional(),
  expectedStudentCount: z.number().int().min(0).optional(),
  status: z.nativeEnum(EventStatus).optional(),
  experimentsFinalized: z.boolean().optional(),
  learningMaterialsReady: z.boolean().optional(),
  description: z.string().max(10000).optional(),
});

router.use(requireAuth, requireSchoolAccount);

const eventInclude = {
  School: { include: { District: true, Region: { include: { State: true } } } },
  Bus: { select: { id: true, busCode: true, registrationNumber: true } },
  _count: { select: { EventRegistration: true } },
  CompletionRequest: { select: { status: true, evidence: true, User: { select: { name: true } } } },
} as const;

const eventsCache = new Map<string, { data: any; expiresAt: number }>();
export function invalidateEventsCache() { eventsCache.clear(); }

export async function syncCompletedEvents() {
  const now = new Date();
  const updated = await prisma.event.updateMany({
    where: {
      eventDate: { not: null, lt: now },
      status: { notIn: [EventStatus.COMPLETED, EventStatus.CANCELLED] },
    },
    data: { status: EventStatus.COMPLETED },
  });
  if (updated.count > 0) {
    invalidateEventsCache();
    emitDataChanged('events', {});
  }
  return updated.count;
}

router.get('/', async (req: AuthRequest, res) => {
  await syncCompletedEvents();
  const schoolId = req.auth!.schoolId || (await ensureSchoolForUser(req.auth!.userId));
  const cacheKey = `${req.auth!.role}:${schoolId || 'all'}`;
  const now = Date.now();
  const cached = eventsCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return res.json(cached.data);

  const where = req.auth!.role === 'ADMIN' ? {} : schoolId ? { schoolId } : { schoolId: '__no_school__' };
  const rows = await prisma.event.findMany({ where, orderBy: { createdAt: 'desc' }, include: eventInclude });
  const result = rows.map(formatAppEvent);
  eventsCache.set(cacheKey, { data: result, expiresAt: now + 20000 });
  res.json(result);
});

router.post('/', requireRole(AppRole.ADMIN), async (req, res) => {
  const p = eventSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid event data.', issues: p.error.issues });

  const now = new Date();
  const eventDate = p.data.scheduledDate ? new Date(p.data.scheduledDate) : null;
  const isPast = eventDate ? eventDate.getTime() + 60 * 1000 < now.getTime() : false;

  if (!isPast && (['IN_PROGRESS', 'COMPLETED'].includes(p.data.status || '') || p.data.experimentsFinalized || p.data.learningMaterialsReady)) {
    return res.status(409).json({ message: 'Create the programme and readiness reviews in Educational delivery before starting an event.' });
  }
  let schoolId: string;
  try {
    schoolId = await ensureSchoolForEvent(p.data);
  } catch (error: any) {
    return res.status(409).json({ message: error?.message || 'Choose an unambiguous school identity.' });
  }
  const initialStatus = isPast ? EventStatus.COMPLETED : (p.data.status || EventStatus.REQUESTED);
  const item = await prisma.event.create({
    data: {
      title: p.data.title,
      schoolId,
      busId: p.data.busId || null,
      eventDate,
      startTime: p.data.expectedArrival || null,
      endTime: p.data.endTime || null,
      expectedStudentCount: p.data.expectedStudentCount ?? null,
      status: initialStatus,
      description: p.data.description || null,
      readinessPercentage: isPast ? 100 : 0,
    },
    include: eventInclude,
  });
  invalidateEventsCache();
  const out = formatAppEvent(item);
  emitDataChanged('events', { id: out.id });
  res.status(201).json(out);
});

router.put('/:id', requireRole(AppRole.ADMIN), async (req, res) => {
  const id = String(req.params.id);
  const p = eventSchema.partial().safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid event data.', issues: p.error.issues });
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ message: 'Event not found.' });
  if (existing.status === 'CANCELLED') return res.status(409).json({ message: 'Closed event records are preserved and cannot be edited.' });

  const now = new Date();
  const effectiveDate = p.data.scheduledDate !== undefined ? (p.data.scheduledDate ? new Date(p.data.scheduledDate) : null) : existing.eventDate;
  const isPast = effectiveDate ? effectiveDate.getTime() + 60 * 1000 < now.getTime() : false;

  if (!isPast && p.data.status && p.data.status !== existing.status && (['IN_PROGRESS', 'COMPLETED'].includes(p.data.status) || existing.status === 'IN_PROGRESS')) {
    return res.status(409).json({ message: 'Use Educational delivery to start or complete the event with readiness checks.' });
  }
  const targetStatus = isPast ? EventStatus.COMPLETED : (p.data.status ?? existing.status);
  const item = await prisma.event.update({
    where: { id },
    data: {
      ...(p.data.title !== undefined ? { title: p.data.title } : {}),
      ...(p.data.busId !== undefined ? { busId: p.data.busId } : {}),
      ...(p.data.expectedArrival !== undefined ? { startTime: p.data.expectedArrival } : {}),
      ...(p.data.endTime !== undefined ? { endTime: p.data.endTime } : {}),
      ...(p.data.expectedStudentCount !== undefined ? { expectedStudentCount: p.data.expectedStudentCount } : {}),
      ...(p.data.description !== undefined ? { description: p.data.description } : {}),
      ...(p.data.scheduledDate !== undefined ? { eventDate: effectiveDate } : {}),
      status: targetStatus,
    },
    include: eventInclude,
  });
  invalidateEventsCache();
  const out = formatAppEvent(item);
  emitDataChanged('events', { id });
  res.json(out);
});

router.post('/:id/register', async (req: AuthRequest, res) => {
  const p = z.object({ notes: z.string().max(3000).optional() }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid registration notes.' });
  const id = String(req.params.id);
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) return res.status(404).json({ message: 'Event not found.' });
  const currentSchool = req.auth!.schoolId || (await ensureSchoolForUser(req.auth!.userId));
  if (req.auth!.role !== 'USER' || !currentSchool || currentSchool !== event.schoolId) {
    return res.status(403).json({ message: 'Register for an event assigned to the school in your profile.' });
  }
  if (['COMPLETED', 'CANCELLED', 'IN_PROGRESS'].includes(event.status)) {
    return res.status(409).json({ message: 'This event is not open for registration.' });
  }
  try {
    const item = await prisma.eventRegistration.create({
      data: { eventId: id, userId: req.auth!.userId, notes: p.data.notes },
    });
    emitDataChanged('registrations', { id: item.id });
    res.status(201).json(item);
  } catch (e: any) {
    if (e.code === 'P2002') return res.status(409).json({ message: 'You are already registered for this event.' });
    throw e;
  }
});

router.get('/my-registrations', async (req: AuthRequest, res) => {
  const rows = await prisma.eventRegistration.findMany({
    where: { userId: req.auth!.userId },
    orderBy: { createdAt: 'desc' },
    include: { Event: { include: eventInclude } },
  });
  res.json(rows.map(r => ({ ...r, event: formatAppEvent(r.Event) })));
});

router.get('/registrations/all', requireRole(AppRole.ADMIN), async (_req, res) => {
  const rows = await prisma.eventRegistration.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      User: { select: { id: true, name: true, email: true, School: { select: { name: true } } } },
      Event: { include: eventInclude },
    },
  });
  res.json(rows.map(r => ({
    ...r,
    user: { id: r.User.id, name: r.User.name, email: r.User.email, schoolName: r.User.School?.name || null },
    event: formatAppEvent(r.Event),
  })));
});

router.put('/registrations/:id', requireRole(AppRole.ADMIN), async (req, res) => {
  const p = z.object({ status: z.nativeEnum(RegistrationStatus) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ message: 'Invalid registration status.' });
  const id = String(req.params.id);
  const existing = await prisma.eventRegistration.findUnique({ where: { id }, include: { Event: true, User: { select: { schoolId: true } } } });
  if (!existing) return res.status(404).json({ message: 'Registration not found.' });
  if (p.data.status === 'APPROVED' && existing.User.schoolId !== existing.Event.schoolId) {
    return res.status(409).json({ message: 'The account school and event school must match before approval.' });
  }
  const item = await prisma.eventRegistration.update({ where: { id }, data: { status: p.data.status } });
  invalidateEventsCache();
  emitDataChanged('registrations', { id });
  res.json(item);
});

export default router;
