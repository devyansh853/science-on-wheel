import { Router, type Response } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireSchoolAccount, type AuthRequest } from '../middleware/auth.js';
import { attendanceSchema, idSchema, logSchema, participantSchema, programSchema, readinessProblems, readinessSchema, sessionSchema, transitionSchema } from '../services/educationValidation.js';
import { emitDataChanged } from '../services/socket.js';
import { formatAppEvent } from '../lib/masterRoles.js';

const router = Router();
router.use(requireAuth, requireSchoolAccount);
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

class Problem extends Error { constructor(public status: number, message: string) { super(message); } }
const fail = (status: number, message: string): never => { throw new Problem(status, message); };
const action = (fn: (req: AuthRequest, res: Response) => Promise<unknown>) => async (req: AuthRequest, res: Response, next: (error?: unknown) => void) => {
  try { await fn(req, res); }
  catch (error) {
    if (error instanceof z.ZodError) res.status(400).json({ message: 'Please check the supplied fields.', issues: error.issues });
    else if (error instanceof Problem) res.status(error.status).json({ message: error.message });
    else next(error);
  }
};
const admin = (req: AuthRequest) => { if (req.auth!.role !== 'ADMIN') fail(403, 'Only administrators can change the programme or readiness.'); };

function formatStudent(s: any) {
  return {
    id: s.id,
    ownerId: s.ownerId || s.userId || '',
    kind: 'STUDENT' as const,
    name: s.name,
    schoolId: s.schoolId,
    schoolName: s.School?.name || 'School',
    udiseCode: s.School?.udiseCode || null,
    grade: s.grade,
    section: s.section || null,
    subject: null,
    totalXp: s.totalXp,
    level: s.level,
    isActive: s.isActive,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

function formatTeacher(t: any) {
  return {
    id: t.id,
    ownerId: t.ownerId || t.userId || '',
    kind: 'TEACHER' as const,
    name: t.name || t.User_Teacher_userIdToUser?.name || 'Teacher',
    schoolId: t.schoolId,
    schoolName: t.School?.name || 'School',
    udiseCode: t.School?.udiseCode || null,
    grade: null,
    section: null,
    subject: t.subjectTaught || null,
    isActive: t.isActive,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

async function findParticipant(id: string) {
  const s = await prisma.student.findUnique({ where: { id }, include: { School: { select: { name: true, udiseCode: true } } } });
  if (s) return { kind: 'STUDENT' as const, raw: s, formatted: formatStudent(s) };
  const t = await prisma.teacher.findUnique({ where: { id }, include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } } });
  if (t) return { kind: 'TEACHER' as const, raw: t, formatted: formatTeacher(t) };
  return null;
}

function canAccessOwner(req: AuthRequest, ownerId: string) {
  return req.auth!.role === 'ADMIN' || req.auth!.userId === ownerId;
}

async function eventFor(req: AuthRequest, write = false) {
  const id = idSchema.parse(req.params.eventId);
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      School: { include: { District: true, Region: { include: { State: true } } } },
      ProgramExperiment: { include: { Experiment: true }, orderBy: { sequence: 'asc' } },
      ReadinessCheck: true,
      CompletionRequest: { include: { User: { select: { name: true } } } },
    },
  });
  if (!event) return fail(404, 'Event not found.');
  if (req.auth!.role !== 'ADMIN') {
    const registration = await prisma.eventRegistration.findUnique({ where: { userId_eventId: { userId: req.auth!.userId, eventId: id } } });
    if (!req.auth!.schoolId || req.auth!.schoolId !== event.schoolId || registration?.status !== 'APPROVED') {
      fail(403, 'An approved registration for your school account is required.');
    }
  }
  if (write && ['CANCELLED', 'COMPLETED'].includes(event.status)) fail(409, 'This event is closed for educational changes.');
  return event;
}

function mapReadinessItems(items: any[]) {
  return items.map(item => ({
    experiment: { isActive: item.Experiment.isActive, safety: item.Experiment.safetyInstructions },
  }));
}

router.get('/options', action(async (req, res) => {
  const eventsRaw = await prisma.event.findMany({
    where: req.auth!.role === 'ADMIN' ? {} : { schoolId: req.auth!.schoolId || '__no_school__', EventRegistration: { some: { userId: req.auth!.userId, status: 'APPROVED' } } },
    include: { School: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  const experimentsRaw = await prisma.experiment.findMany({
    where: { isActive: true },
    orderBy: { title: 'asc' },
  });
  const ownersRaw = req.auth!.role === 'ADMIN'
    ? await prisma.user.findMany({ where: { status: 'ACTIVE', schoolId: { not: null } }, select: { id: true, name: true, School: { select: { name: true } } }, orderBy: { name: 'asc' } })
    : [];
  res.json({
    events: eventsRaw.map(e => ({ id: e.id, title: e.title || `Visit to ${e.School.name}`, schoolName: e.School.name, status: e.status })),
    experiments: experimentsRaw.map(e => ({ id: e.id, name: e.title, safety: e.safetyInstructions, materials: e.materials, objective: e.objective, durationMins: e.durationMinutes })),
    owners: ownersRaw.map(o => ({ id: o.id, name: o.name, schoolName: o.School?.name || null })),
  });
}));

router.get('/participants', action(async (req, res) => {
  const query = z.object({ search: z.string().max(150).optional(), grade: z.string().max(40).optional(), kind: z.enum(['STUDENT', 'TEACHER']).optional(), archived: z.enum(['true', 'false']).optional() }).parse(req.query);
  const isActive = query.archived !== 'true';
  const ownerFilter = req.auth!.role === 'ADMIN' ? {} : { OR: [{ ownerId: req.auth!.userId }, { userId: req.auth!.userId }] };

  const [students, teachers] = await Promise.all([
    query.kind === 'TEACHER'
      ? Promise.resolve([])
      : prisma.student.findMany({
          where: {
            isActive,
            ...ownerFilter,
            ...(query.grade ? { grade: query.grade } : {}),
            ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
          },
          include: { School: { select: { name: true, udiseCode: true } } },
          orderBy: { name: 'asc' },
          take: 500,
        }),
    query.kind === 'STUDENT' || query.grade
      ? Promise.resolve([])
      : prisma.teacher.findMany({
          where: {
            isActive,
            ...ownerFilter,
            ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
          },
          include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } },
          orderBy: { name: 'asc' },
          take: 500,
        }),
  ]);
  const combined = [...students.map(formatStudent), ...teachers.map(formatTeacher)].sort((a, b) => a.name.localeCompare(b.name));
  res.json(combined);
}));

router.post('/participants', action(async (req, res) => {
  const data = participantSchema.parse(req.body);
  if (req.auth!.role !== 'ADMIN' && data.ownerId && data.ownerId !== req.auth!.userId) {
    fail(403, 'You can only create your own participant records.');
  }
  const ownerId = req.auth!.role === 'ADMIN' ? data.ownerId || req.auth!.userId : req.auth!.userId;
  const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true, schoolId: true } });
  if (!owner?.schoolId) return fail(400, 'Link this account to a school before adding participants.');

  if (data.kind === 'STUDENT') {
    const created = await prisma.student.create({
      data: {
        ownerId: owner.id,
        schoolId: owner.schoolId,
        name: data.name,
        grade: data.grade || 'Class 6',
        section: data.section || null,
      },
      include: { School: { select: { name: true, udiseCode: true } } },
    });
    const out = formatStudent(created);
    emitDataChanged('education', { id: out.id });
    return res.status(201).json(out);
  }
  const created = await prisma.teacher.create({
    data: {
      ownerId: owner.id,
      schoolId: owner.schoolId,
      name: data.name,
      subjectTaught: data.subject || null,
    },
    include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } },
  });
  const out = formatTeacher(created);
  emitDataChanged('education', { id: out.id });
  res.status(201).json(out);
}));

router.patch('/participants/:id', action(async (req, res) => {
  const found = await findParticipant(idSchema.parse(req.params.id));
  if (!found || !canAccessOwner(req, found.formatted.ownerId)) return fail(404, 'Participant not found.');
  const data = participantSchema.omit({ ownerId: true }).parse(req.body);
  if (found.kind === 'STUDENT') {
    const updated = await prisma.student.update({
      where: { id: found.raw.id },
      data: { name: data.name, grade: data.grade || (found.raw as any).grade, section: data.section ?? null },
      include: { School: { select: { name: true, udiseCode: true } } },
    });
    const out = formatStudent(updated);
    emitDataChanged('education', { id: out.id });
    return res.json(out);
  }
  const updated = await prisma.teacher.update({
    where: { id: found.raw.id },
    data: { name: data.name, subjectTaught: data.subject ?? null },
    include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } },
  });
  const out = formatTeacher(updated);
  emitDataChanged('education', { id: out.id });
  res.json(out);
}));

router.post('/participants/:id/archive', action(async (req, res) => {
  z.object({}).strict().parse(req.body);
  const found = await findParticipant(idSchema.parse(req.params.id));
  if (!found || !canAccessOwner(req, found.formatted.ownerId)) return fail(404, 'Participant not found.');
  if (found.kind === 'STUDENT') {
    const updated = await prisma.student.update({ where: { id: found.raw.id }, data: { isActive: false }, include: { School: { select: { name: true, udiseCode: true } } } });
    emitDataChanged('education', { id: updated.id });
    return res.json(formatStudent(updated));
  }
  const updated = await prisma.teacher.update({ where: { id: found.raw.id }, data: { isActive: false }, include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } } });
  emitDataChanged('education', { id: updated.id });
  res.json(formatTeacher(updated));
}));

router.get('/participants/:id/history', action(async (req, res) => {
  const found = await findParticipant(idSchema.parse(req.params.id));
  if (!found || !canAccessOwner(req, found.formatted.ownerId)) return fail(404, 'Participant not found.');
  const whereRel = found.kind === 'STUDENT' ? { studentId: found.raw.id } : { teacherId: found.raw.id };
  const [attendance, sessions, submissions, certificates] = await Promise.all([
    prisma.attendance.findMany({ where: whereRel, include: { Event: { select: { id: true, title: true } } }, orderBy: { createdAt: 'desc' } }),
    prisma.sessionParticipant.findMany({ where: whereRel, include: { ExperimentSession: { include: { Experiment: { select: { title: true } }, Event: { select: { title: true } } } } } }),
    prisma.assignmentSubmission.findMany({ where: whereRel, include: { LearningAssignment: { select: { title: true, maxScore: true } } }, orderBy: { submittedAt: 'desc' } }),
    found.kind === 'STUDENT' ? prisma.certificate.findMany({ where: { studentId: found.raw.id }, orderBy: { issuedAt: 'desc' } }) : Promise.resolve([]),
  ]);
  res.json({
    participant: found.formatted,
    attendance: attendance.map(a => ({ id: a.id, eventId: a.eventId, status: a.isPresent ? 'PRESENT' : 'ABSENT', recordedAt: a.createdAt, event: { id: a.Event.id, title: a.Event.title } })),
    sessions: sessions.map(s => ({
      session: {
        id: s.ExperimentSession.id,
        durationMins: s.ExperimentSession.durationMinutes,
        effectiveness: s.ExperimentSession.effectiveness,
        createdAt: s.ExperimentSession.createdAt,
        experiment: { name: s.ExperimentSession.Experiment.title },
        event: { title: s.ExperimentSession.Event.title },
      },
    })),
    submissions: submissions.map(s => ({ ...s, assignment: s.LearningAssignment })),
    certificates,
  });
}));

router.get('/events/:eventId', action(async (req, res) => {
  const event = await eventFor(req);
  const [attendanceRaw, logsRaw, sessionsRaw] = await Promise.all([
    prisma.attendance.findMany({
      where: { eventId: event.id },
      include: {
        Student: { include: { School: { select: { name: true, udiseCode: true } } } },
        Teacher: { include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } } },
      },
    }),
    prisma.classroomLog.findMany({
      where: { eventId: event.id, ...(req.auth!.role === 'ADMIN' ? {} : { authorId: req.auth!.userId }) },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.experimentSession.findMany({
      where: { eventId: event.id },
      include: {
        Experiment: { select: { title: true } },
        SessionParticipant: {
          include: {
            Student: { include: { School: { select: { name: true, udiseCode: true } } } },
            Teacher: { include: { School: { select: { name: true, udiseCode: true } }, User_Teacher_userIdToUser: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const eventOut = {
    ...formatAppEvent(event),
    programItems: event.ProgramExperiment.map(pi => ({
      id: pi.id,
      eventId: pi.eventId,
      experimentId: pi.experimentId,
      sequence: pi.sequence,
      objectives: pi.objectives,
      durationMins: pi.durationMinutes,
      targetGrade: pi.targetGrade,
      experiment: { id: pi.Experiment.id, name: pi.Experiment.title, subject: pi.Experiment.subject, isActive: pi.Experiment.isActive, safety: pi.Experiment.safetyInstructions, materials: pi.Experiment.materials },
    })),
    readinessChecks: event.ReadinessCheck.map(rc => ({ ...rc, reviewedBy: rc.reviewedById })),
  };
  const attendance = attendanceRaw
    .map(a => {
      const p = a.Student ? formatStudent(a.Student) : a.Teacher ? formatTeacher(a.Teacher) : null;
      return p ? { id: a.id, eventId: a.eventId, participantId: p.id, status: a.isPresent ? 'PRESENT' : 'ABSENT', recordedAt: a.createdAt, participant: p } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x) && canAccessOwner(req, x!.participant.ownerId));
  const logs = logsRaw.map(l => ({ id: l.id, eventId: l.eventId, authorId: l.authorId, category: l.category, note: l.notes, createdAt: l.createdAt }));
  const sessions = sessionsRaw.map(s => ({
    id: s.id,
    experimentId: s.experimentId,
    durationMins: s.durationMinutes,
    effectiveness: s.effectiveness,
    participantNote: req.auth!.role === 'ADMIN' ? s.notes : undefined,
    createdAt: s.createdAt,
    experiment: { name: s.Experiment.title },
    participants: s.SessionParticipant
      .map(sp => {
        const p = sp.Student ? formatStudent(sp.Student) : sp.Teacher ? formatTeacher(sp.Teacher) : null;
        return p ? { participantId: p.id, participant: p } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x) && canAccessOwner(req, x!.participant.ownerId)),
  }));
  res.json({
    event: eventOut,
    attendance,
    logs,
    sessions,
    readinessProblems: readinessProblems(mapReadinessItems(event.ProgramExperiment), event.ReadinessCheck),
  });
}));

async function resetReadiness(eventId: string, tx: Prisma.TransactionClient) {
  await tx.readinessCheck.updateMany({ where: { eventId }, data: { completed: false, reviewedById: null } });
  await tx.event.update({ where: { id: eventId }, data: { experimentsFinalized: false, learningMaterialsReady: false, readinessPercentage: 0 } });
}

router.put('/events/:eventId/programme', action(async (req, res) => {
  admin(req);
  const event = await eventFor(req, true);
  const data = programSchema.parse(req.body);
  if (event.status === 'IN_PROGRESS') fail(409, 'The programme is locked during execution.');
  const exp = await prisma.experiment.findUnique({ where: { id: data.experimentId } });
  if (!exp?.isActive) fail(400, 'Select an active experiment.');
  const item = await prisma.$transaction(async tx => {
    const existing = await tx.programExperiment.findFirst({ where: { eventId: event.id, experimentId: data.experimentId } });
    const saved = existing
      ? await tx.programExperiment.update({ where: { id: existing.id }, data: { sequence: data.sequence, objectives: data.objectives, durationMinutes: data.durationMins, targetGrade: data.targetGrade || null } })
      : await tx.programExperiment.create({ data: { eventId: event.id, experimentId: data.experimentId, sequence: data.sequence, objectives: data.objectives, durationMinutes: data.durationMins, targetGrade: data.targetGrade || null } });
    await resetReadiness(event.id, tx);
    return saved;
  });
  emitDataChanged('events', { id: event.id });
  res.json({ ...item, durationMins: item.durationMinutes });
}));

router.delete('/events/:eventId/programme/:experimentId', action(async (req, res) => {
  admin(req);
  const event = await eventFor(req, true);
  const experimentId = idSchema.parse(req.params.experimentId);
  if (event.status === 'IN_PROGRESS') fail(409, 'The programme is locked during execution.');
  await prisma.$transaction(async tx => {
    await tx.programExperiment.deleteMany({ where: { eventId: event.id, experimentId } });
    await resetReadiness(event.id, tx);
  });
  emitDataChanged('events', { id: event.id });
  emitDataChanged('education', { id: event.id });
  res.json({ removed: true });
}));

router.put('/events/:eventId/readiness', action(async (req, res) => {
  admin(req);
  const event = await eventFor(req, true);
  const data = readinessSchema.parse(req.body);
  const label = data.category === 'SAFETY' ? 'Safety review' : 'Materials checklist';
  const result = await prisma.readinessCheck.upsert({
    where: { eventId_category_label: { eventId: event.id, category: data.category, label } },
    create: { eventId: event.id, category: data.category, label, completed: data.completed, evidence: data.evidence, reviewedById: req.auth!.userId },
    update: { completed: data.completed, evidence: data.evidence, reviewedById: req.auth!.userId },
  });
  const allChecks = await prisma.readinessCheck.findMany({ where: { eventId: event.id } });
  const doneCount = allChecks.filter(c => c.completed).length;
  const readinessPercentage = Math.min(100, Math.round((doneCount / 2) * 100));
  await prisma.event.update({ where: { id: event.id }, data: { readinessPercentage } });
  emitDataChanged('events', { id: event.id });
  emitDataChanged('education', { id: event.id });
  res.json(result);
}));

router.post('/events/:eventId/status', action(async (req, res) => {
  admin(req);
  const event = await eventFor(req, true);
  const { status } = transitionSchema.parse(req.body);
  if (status === 'IN_PROGRESS' && !['CONFIRMED', 'SCHEDULED', 'READINESS_VERIFIED', 'ON_SITE'].includes(event.status)) fail(409, 'Only confirmed or scheduled events can start.');
  if (status === 'COMPLETED' && event.status !== 'IN_PROGRESS') fail(409, 'Start the event before completing it.');
  const problems = readinessProblems(mapReadinessItems(event.ProgramExperiment), event.ReadinessCheck);
  if (problems.length) fail(409, problems.join(' '));
  const result = await prisma.event.update({ where: { id: event.id }, data: { status, experimentsFinalized: true, learningMaterialsReady: true, readinessPercentage: 100 } });
  emitDataChanged('events', { id: event.id });
  emitDataChanged('education', { id: event.id });
  res.json(result);
}));

router.post('/events/:eventId/completion-request', action(async (req, res) => {
  if (req.auth!.role === 'ADMIN') fail(403, 'Administrators finalize completion in the delivery controls.');
  const event = await eventFor(req, true);
  if (event.status !== 'IN_PROGRESS') fail(409, 'Request completion after the event has started.');
  const data = z.object({ evidence: z.string().trim().min(10).max(3000) }).strict().parse(req.body);
  const present = await prisma.attendance.count({ where: { eventId: event.id, isPresent: true } });
  if (!present) fail(409, 'Record at least one PRESENT participant before requesting completion.');
  const existing = await prisma.completionRequest.findFirst({ where: { eventId: event.id } });
  const request = existing
    ? await prisma.completionRequest.update({ where: { id: existing.id }, data: { requesterId: req.auth!.userId, evidence: data.evidence, status: 'REQUESTED' } })
    : await prisma.completionRequest.create({ data: { eventId: event.id, requesterId: req.auth!.userId, evidence: data.evidence } });
  emitDataChanged('events', { id: event.id });
  emitDataChanged('education', { id: event.id });
  res.status(201).json(request);
}));

router.put('/events/:eventId/attendance', action(async (req, res) => {
  const event = await eventFor(req, true);
  const data = attendanceSchema.parse(req.body);
  const found = await findParticipant(data.participantId);
  if (!found || !canAccessOwner(req, found.formatted.ownerId)) return fail(404, 'Participant not found.');
  if (found.formatted.schoolId !== event.schoolId) return fail(400, 'Participant and event schools must match.');
  if (event.status !== 'IN_PROGRESS') return fail(409, 'Start the event before recording attendance.');
  const isPresent = data.status === 'PRESENT';
  const whereRel = found.kind === 'STUDENT' ? { eventId: event.id, studentId: found.raw.id } : { eventId: event.id, teacherId: found.raw.id };
  const existing = await prisma.attendance.findFirst({ where: whereRel });
  const saved = existing
    ? await prisma.attendance.update({ where: { id: existing.id }, data: { isPresent, recordedById: req.auth!.userId } })
    : await prisma.attendance.create({ data: { ...whereRel, isPresent, recordedById: req.auth!.userId } });
  emitDataChanged('education', { id: saved.id });
  emitDataChanged('events', { id: event.id });
  res.json({ ...saved, participantId: found.raw.id, status: saved.isPresent ? 'PRESENT' : 'ABSENT', recordedAt: saved.createdAt });
}));

router.post('/events/:eventId/logs', action(async (req, res) => {
  const event = await eventFor(req, true);
  const data = logSchema.parse(req.body);
  if (event.status !== 'IN_PROGRESS') fail(409, 'Start the event before recording classroom observations.');
  const item = await prisma.classroomLog.create({ data: { eventId: event.id, authorId: req.auth!.userId, category: data.category, notes: data.note } });
  emitDataChanged('education', { id: item.id });
  res.status(201).json({ ...item, note: item.notes });
}));

router.post('/events/:eventId/sessions', action(async (req, res) => {
  const event = await eventFor(req, true);
  const data = sessionSchema.parse(req.body);
  if (event.status !== 'IN_PROGRESS') fail(409, 'Start the event before recording a session.');
  const problems = readinessProblems(mapReadinessItems(event.ProgramExperiment), event.ReadinessCheck);
  if (problems.length) fail(409, problems.join(' '));
  if (!event.ProgramExperiment.some(item => item.experimentId === data.experimentId && item.Experiment.isActive)) {
    fail(400, 'Choose an active experiment assigned to this programme.');
  }
  const participants = await Promise.all(data.participantIds.map(id => findParticipant(id)));
  if (participants.some(p => !p || p.formatted.schoolId !== event.schoolId)) {
    fail(400, 'Every session participant must belong to this event school.');
  }
  const created = await prisma.experimentSession.create({
    data: {
      eventId: event.id,
      experimentId: data.experimentId,
      conductedById: req.auth!.userId,
      studentsParticipated: participants.filter(p => p?.kind === 'STUDENT').length,
      durationMinutes: data.durationMins,
      effectiveness: data.effectiveness,
      notes: data.participantNote || null,
      SessionParticipant: {
        create: participants.map(p => (p!.kind === 'STUDENT' ? { studentId: p!.raw.id } : { teacherId: p!.raw.id })),
      },
    },
  });
  emitDataChanged('education', { id: created.id });
  emitDataChanged('events', { id: event.id });
  res.status(201).json({ ...created, durationMins: created.durationMinutes, participantNote: created.notes });
}));

export default router;
