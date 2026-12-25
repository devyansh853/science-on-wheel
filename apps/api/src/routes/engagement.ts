import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { ResourceType } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { resourceInput, assignmentInput, submissionInput, reviewInput, certificateInput, announcementInput, certificateEligible, verificationPayload, certificateDisplayTitle, certificateType } from '../services/engagementPolicy.js';
import { emitDataChanged } from '../services/socket.js';
import { AppRole } from '../lib/masterRoles.js';

const admin = requireRole(AppRole.ADMIN);
const id = (req: AuthRequest) => String(req.params.id);
const isAdmin = (req: AuthRequest) => req.auth!.role === 'ADMIN';
const fail = (message: string, status = 400) => Object.assign(new Error(message), { status });

async function notify(tx: any, createdById: string, userIds: string[], title: string, content: string, kind = 'ANNOUNCEMENT') {
  return tx.announcement.create({
    data: {
      createdById,
      title,
      content,
      kind,
      targetRoles: [],
      MessageDelivery: { create: [...new Set(userIds)].map(userId => ({ userId })) },
    },
  });
}

function formatResource(r: any) {
  return { ...r, kind: r.resourceType, grade: r.targetGrade, url: r.fileUrl, body: r.body || '' };
}

function formatAssignment(a: any) {
  return {
    ...a,
    createdBy: a.createdById,
    schoolName: a.School?.name || a.Event?.School?.name || 'School',
    event: a.Event ? { id: a.Event.id, title: a.Event.title || 'Event' } : null,
    resource: a.LearningResource ? { id: a.LearningResource.id, title: a.LearningResource.title } : null,
    submissions: (a.AssignmentSubmission || []).map((s: any) => ({
      ...s,
      participantId: s.studentId || s.teacherId,
      participant: s.Student ? { name: s.Student.name, ownerId: s.Student.ownerId || s.Student.userId } : s.Teacher ? { name: s.Teacher.name, ownerId: s.Teacher.ownerId || s.Teacher.userId } : null,
    })),
  };
}

export function createEngagementRouter(db = prisma, authenticate: RequestHandler = requireAuth) {
  const router = Router();

  // Public verification endpoint (no PII exposed)
  router.get('/verify/:code', async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.code).success) return res.status(404).json({ message: 'Certificate not found.' });
    const item = await db.certificate.findUnique({ where: { publicCode: String(req.params.code) }, select: { title: true, issuedAt: true, revokedAt: true } });
    if (!item) return res.status(404).json({ message: 'Certificate not found.' });
    res.set('Cache-Control', 'no-store').json({ ...verificationPayload(item), type: certificateType(item.title) });
  });

  router.use(authenticate);
  router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

  router.get('/overview', async (req: AuthRequest, res) => {
    const all = isAdmin(req);
    const userId = req.auth!.userId;
    const [events, students, teachers, accounts] = await Promise.all([
      db.event.findMany({
        where: all ? {} : { EventRegistration: { some: { userId, status: 'APPROVED' } } },
        include: { School: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      db.student.findMany({ where: all ? {} : { OR: [{ ownerId: userId }, { userId }] }, include: { School: { select: { name: true } } }, orderBy: { name: 'asc' } }),
      db.teacher.findMany({ where: all ? {} : { OR: [{ ownerId: userId }, { userId }] }, include: { School: { select: { name: true } } }, orderBy: { name: 'asc' } }),
      all ? db.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true, name: true, School: { select: { name: true } } }, orderBy: { name: 'asc' } }) : Promise.resolve([]),
    ]);
    res.json({
      events: events.map(e => ({ id: e.id, title: e.title || 'Event', schoolName: e.School.name, status: e.status })),
      participants: [
        ...students.map(s => ({ id: s.id, name: s.name, schoolName: s.School.name, ownerId: s.ownerId || s.userId || '', isActive: s.isActive })),
        ...teachers.map(t => ({ id: t.id, name: t.name || 'Teacher', schoolName: t.School.name, ownerId: t.ownerId || t.userId || '', isActive: t.isActive })),
      ],
      accounts: accounts.map(a => ({ id: a.id, name: a.name, schoolName: a.School?.name || null })),
      isAdmin: all,
    });
  });

  router.get('/resources', async (req: AuthRequest, res) => {
    const rows = await db.learningResource.findMany({
      where: isAdmin(req) ? {} : { isPublished: true },
      orderBy: { updatedAt: 'desc' },
    });
    res.json(rows.map(formatResource));
  });

  router.post('/resources', admin, async (req: AuthRequest, res) => {
    const data = resourceInput.parse(req.body);
    const item = await db.learningResource.create({
      data: {
        authorId: req.auth!.userId,
        title: data.title,
        resourceType: data.kind as ResourceType,
        subject: data.subject,
        targetGrade: data.grade || null,
        fileUrl: data.url || null,
        body: data.body,
        safetyLevel: data.safetyLevel,
        isPublished: data.isPublished,
      },
    });
    emitDataChanged('engagement', { id: item.id });
    res.status(201).json(formatResource(item));
  });

  router.put('/resources/:id', admin, async (req: AuthRequest, res) => {
    const data = resourceInput.parse(req.body);
    const item = await db.$transaction(async tx => {
      const previous = await tx.learningResource.findUnique({ where: { id: id(req) } });
      if (!previous) throw fail('Resource not found.', 404);
      await tx.learningResource.update({ where: { id: previous.id }, data: { isPublished: false } });
      return tx.learningResource.create({
        data: {
          authorId: req.auth!.userId,
          title: data.title,
          resourceType: data.kind as ResourceType,
          subject: data.subject,
          targetGrade: data.grade || null,
          fileUrl: data.url || null,
          body: data.body,
          safetyLevel: data.safetyLevel,
          isPublished: data.isPublished,
          version: previous.version + 1,
        },
      });
    });
    emitDataChanged('engagement', { id: item.id });
    res.json(formatResource(item));
  });

  router.get('/assignments', async (req: AuthRequest, res) => {
    const rows = await db.learningAssignment.findMany({
      where: isAdmin(req) ? {} : { isPublished: true, Event: { EventRegistration: { some: { userId: req.auth!.userId, status: 'APPROVED' } } } },
      include: {
        School: { select: { name: true } },
        Event: { select: { id: true, title: true, School: { select: { name: true } } } },
        LearningResource: { select: { id: true, title: true } },
        AssignmentSubmission: {
          include: {
            Student: { select: { name: true, ownerId: true, userId: true } },
            Teacher: { select: { name: true, ownerId: true, userId: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(rows.map(formatAssignment));
  });

  router.post('/assignments', admin, async (req: AuthRequest, res) => {
    const data = assignmentInput.parse(req.body);
    const event = await db.event.findUnique({ where: { id: data.eventId }, select: { id: true, schoolId: true } });
    if (!event) throw fail('Event not found.', 404);
    const item = await db.learningAssignment.create({
      data: {
        createdById: req.auth!.userId,
        eventId: event.id,
        schoolId: event.schoolId,
        resourceId: data.resourceId || null,
        title: data.title,
        instructions: data.instructions,
        phase: data.phase,
        dueAt: data.dueAt ? new Date(data.dueAt) : null,
        maxScore: data.maxScore,
        isPublished: data.isPublished,
      },
    });
    emitDataChanged('engagement', { id: item.id });
    res.status(201).json(item);
  });

  router.post('/assignments/:id/submissions', async (req: AuthRequest, res) => {
    const data = submissionInput.parse(req.body);
    const assignment = await db.learningAssignment.findUnique({ where: { id: id(req) } });
    if (!assignment) throw fail('Assignment not found.', 404);
    if (!assignment.isPublished) throw fail('Publish the assignment before recording a submission.', 409);

    const student = await db.student.findUnique({ where: { id: data.participantId } });
    const teacher = !student ? await db.teacher.findUnique({ where: { id: data.participantId } }) : null;
    if (!student && !teacher) throw fail('Participant unavailable.', 404);

    const whereRel = student ? { assignmentId: assignment.id, studentId: student.id } : { assignmentId: assignment.id, teacherId: teacher!.id };
    const existing = await db.assignmentSubmission.findFirst({ where: whereRel });
    const item = existing
      ? await db.assignmentSubmission.update({ where: { id: existing.id }, data: { response: data.response, score: null, review: null, reviewedById: null, reviewedAt: null, submittedAt: new Date() } })
      : await db.assignmentSubmission.create({ data: { ...whereRel, response: data.response } });
    emitDataChanged('engagement', { id: item.id });
    res.json(item);
  });

  router.post('/submissions/:id/review', admin, async (req: AuthRequest, res) => {
    const data = reviewInput.parse(req.body);
    const result = await db.$transaction(async tx => {
      const submission = await tx.assignmentSubmission.findUnique({
        where: { id: id(req) },
        include: { LearningAssignment: true, Student: true, Teacher: true },
      });
      if (!submission) throw fail('Submission not found.', 404);
      if (data.score > submission.LearningAssignment.maxScore) throw fail('Score exceeds the assignment maximum.');
      const item = await tx.assignmentSubmission.update({
        where: { id: submission.id },
        data: { score: data.score, review: data.review, reviewedById: req.auth!.userId, reviewedAt: new Date() },
      });
      const ownerId = submission.Student?.ownerId || submission.Teacher?.ownerId || submission.Student?.userId || submission.Teacher?.userId;
      if (ownerId) {
        await notify(tx, req.auth!.userId, [ownerId], 'Assignment reviewed', `${submission.LearningAssignment.title}: ${data.score}/${submission.LearningAssignment.maxScore}. ${data.review}`);
      }
      return item;
    });
    emitDataChanged('engagement', { id: result.id });
    res.json(result);
  });

  router.get('/certificates', async (req: AuthRequest, res) => {
    const rows = await db.certificate.findMany({
      where: isAdmin(req) ? {} : { Student: { OR: [{ ownerId: req.auth!.userId }, { userId: req.auth!.userId }] } },
      include: { Student: { select: { name: true, School: { select: { name: true } } } } },
      orderBy: { issuedAt: 'desc' },
    });
    res.json(rows.map(row => ({
      ...row,
      participantId: row.studentId,
      participant: { name: row.Student.name, schoolName: row.Student.School.name },
      title: certificateDisplayTitle(row.title),
      type: certificateType(row.title),
    })));
  });

  router.post('/certificates', admin, async (req: AuthRequest, res) => {
    const data = certificateInput.parse(req.body);
    const student = await db.student.findUnique({ where: { id: data.participantId }, include: { School: { select: { name: true } } } });
    if (!student) throw fail('Certificates in Master DB require a Student record ID.', 400);
    const existing = await db.certificate.findFirst({ where: { studentId: student.id, eventId: data.eventId } });
    if (existing) {
      return res.json({ ...existing, participantId: existing.studentId, title: certificateDisplayTitle(existing.title), type: certificateType(existing.title) });
    }
    const event = await db.event.findUnique({ where: { id: data.eventId } });
    const attendance = await db.attendance.findFirst({ where: { eventId: data.eventId, studentId: student.id } });
    const eligible = event && attendance && certificateEligible(event.status, attendance.isPresent ? 'PRESENT' : 'ABSENT');
    if (!data.adminOverride && !eligible) {
      throw fail('Certificates require a COMPLETED event and PRESENT attendance (or adminOverride).');
    }
    const publicCode = crypto.randomUUID();
    const item = await db.$transaction(async tx => {
      const created = await tx.certificate.create({
        data: {
          publicCode,
          studentId: student.id,
          eventId: data.eventId,
          title: `[${data.type}] ${data.title}`,
          issuedById: req.auth!.userId,
        },
      });
      const ownerId = student.ownerId || student.userId;
      if (ownerId) {
        await notify(tx, req.auth!.userId, [ownerId], 'Certificate issued', 'A participation certificate is ready in your Certificates tab.');
      }
      return created;
    });
    emitDataChanged('engagement', {});
    emitDataChanged('certificates', {});
    res.json({
      ...item,
      participantId: item.studentId,
      participant: { name: student.name, schoolName: student.School.name },
      title: data.title,
      type: data.type,
    });
  });

  router.post('/certificates/:id/revoke', admin, async (req: AuthRequest, res) => {
    const data = z.object({ reason: z.string().trim().min(1).max(1000) }).strict().parse(req.body);
    const item = await db.certificate.update({ where: { id: id(req) }, data: { revokedAt: new Date(), revocationReason: data.reason } });
    emitDataChanged('engagement', {});
    emitDataChanged('certificates', {});
    res.json(item);
  });

  router.get('/inbox', async (req: AuthRequest, res) => {
    const rows = await db.messageDelivery.findMany({
      where: { userId: req.auth!.userId },
      include: { Announcement: true },
      orderBy: { Announcement: { createdAt: 'desc' } },
    });
    res.json(rows.map(r => ({ ...r, announcement: { ...r.Announcement, body: r.Announcement.content } })));
  });

  router.post('/inbox/:id/read', async (req: AuthRequest, res) => {
    await db.messageDelivery.updateMany({ where: { id: id(req), userId: req.auth!.userId, readAt: null }, data: { readAt: new Date() } });
    res.json({ ok: true });
  });

  router.get('/announcements', admin, async (_req, res) => {
    const rows = await db.announcement.findMany({
      include: { MessageDelivery: { select: { userId: true, readAt: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json(rows.map(r => ({ ...r, body: r.content, deliveries: r.MessageDelivery })));
  });

  router.post('/announcements', admin, async (req: AuthRequest, res) => {
    const data = announcementInput.parse(req.body);
    const accounts = await db.user.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { id: { in: data.userIds } },
          ...(data.eventId ? [{ EventRegistration: { some: { eventId: data.eventId, status: 'APPROVED' as const } } }] : []),
        ],
      },
      select: { id: true },
    });
    if (!accounts.length) throw fail('No active recipients match this selection.');
    const item = await notify(db, req.auth!.userId, accounts.map(x => x.id), data.title, data.body, data.kind);
    emitDataChanged('engagement', {});
    emitDataChanged('announcements', {});
    res.status(201).json({ ...item, body: item.content, recipientCount: accounts.length });
  });

  router.use((error: any, _req: any, res: any, next: any) => {
    if (error instanceof z.ZodError) return res.status(400).json({ message: error.issues.map(x => x.message).join(' ') });
    if (error.status) return res.status(error.status).json({ message: error.message });
    if (error.code === 'P2025') return res.status(404).json({ message: 'Record not found.' });
    if (error.code === 'P2002') return res.status(409).json({ message: 'This record already exists.' });
    next(error);
  });

  return router;
}

export default createEngagementRouter();
