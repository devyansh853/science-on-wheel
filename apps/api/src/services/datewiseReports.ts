import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { average, csvCell } from './reportHelpers.js';

export interface DatewiseReportInput {
  date: string; // YYYY-MM-DD (IST)
  endDate?: string; // optional YYYY-MM-DD for range
  kind?: 'DAILY' | 'SCHOOL_DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM_RANGE' | 'ANNUAL';
  schoolId?: string | null;
  districtId?: string | null;
  regionId?: string | null;
  generatedById?: string | null;
}

function istDayStart(dateStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('Date must be YYYY-MM-DD.');
  const d = new Date(`${dateStr}T00:00:00.000+05:30`);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date.');
  return d;
}

function istNextDayStart(dateStr: string): Date {
  const start = istDayStart(dateStr);
  return new Date(start.getTime() + 86400 * 1000);
}

export function buildDatewiseKey(kind: string, date: string, endDate?: string, schoolId?: string | null, districtId?: string | null) {
  const scope = schoolId ? `school:${schoolId}` : districtId ? `district:${districtId}` : 'ALL';
  const span = endDate && endDate !== date ? `${date}..${endDate}` : date;
  return `${kind}:${span}:${scope}`;
}

export async function generateAndStoreDatewiseReport(input: DatewiseReportInput) {
  const startDate = input.date;
  const endDate = input.endDate && input.endDate >= startDate ? input.endDate : startDate;
  const kind = input.kind || (input.schoolId ? 'SCHOOL_DAILY' : endDate !== startDate ? 'CUSTOM_RANGE' : 'DAILY');
  const periodStart = istDayStart(startDate);
  const periodEnd = istNextDayStart(endDate);
  const range = { gte: periodStart, lt: periodEnd };

  const schoolFilter = input.schoolId
    ? { id: input.schoolId }
    : input.districtId
      ? { districtId: input.districtId }
      : input.regionId
        ? { regionId: input.regionId }
        : undefined;

  const eventWhere: Prisma.EventWhereInput = {
    OR: [{ eventDate: range }, { eventDate: null, createdAt: range }],
    ...(schoolFilter ? { School: schoolFilter } : {}),
  };

  const [events, sessions, attendance, games, quizzes, feedback, certificates] = await Promise.all([
    prisma.event.findMany({
      where: eventWhere,
      include: { School: { include: { District: true, Region: true } } },
      orderBy: { eventDate: 'asc' },
    }),
    prisma.experimentSession.findMany({
      where: { createdAt: range, ...(schoolFilter ? { Event: { School: schoolFilter } } : {}) },
      include: {
        Experiment: { select: { id: true, title: true, subject: true } },
        Event: { select: { id: true, title: true, schoolId: true, School: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.attendance.findMany({
      where: { createdAt: range, ...(schoolFilter ? { Event: { School: schoolFilter } } : {}) },
      select: { id: true, eventId: true, studentId: true, teacherId: true, isPresent: true, createdAt: true },
    }),
    prisma.gameScore.findMany({
      where: { createdAt: range, ...(schoolFilter ? { User: { schoolId: input.schoolId || undefined, districtId: input.districtId || undefined, regionId: input.regionId || undefined } } : {}) },
      include: { Game: { select: { id: true, title: true, slug: true, subject: true } }, User: { select: { id: true, name: true, schoolId: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.quizAttempt.findMany({
      where: { createdAt: range, ...(schoolFilter ? { User: { schoolId: input.schoolId || undefined, districtId: input.districtId || undefined, regionId: input.regionId || undefined } } : {}) },
      select: { id: true, userId: true, studentId: true, score: true, maxScore: true, accuracy: true, createdAt: true },
    }),
    prisma.feedback.findMany({
      where: { createdAt: range, ...(schoolFilter ? { School: schoolFilter } : {}) },
      select: { id: true, userId: true, eventId: true, schoolId: true, userRole: true, rating: true, comments: true, createdAt: true },
    }),
    prisma.certificate.findMany({
      where: { issuedAt: range, revokedAt: null, ...(schoolFilter ? { Student: { School: schoolFilter } } : {}) },
      select: { id: true, publicCode: true, studentId: true, eventId: true, title: true, issuedAt: true },
    }),
  ]);

  const studentsPresent = new Set(attendance.filter(a => a.isPresent && a.studentId).map(a => a.studentId!)).size;
  const teachersPresent = new Set(attendance.filter(a => a.isPresent && a.teacherId).map(a => a.teacherId!)).size;
  const completedEvents = events.filter(e => e.status === 'COMPLETED').length;
  const avgQuizPercent = average(quizzes.filter(q => q.maxScore > 0).map(q => (100 * q.score) / q.maxScore));
  const avgGameScore = average(games.map(g => g.score));
  const avgFeedbackRating = average(feedback.map(f => f.rating));

  const schoolMap = new Map<string, { schoolId: string; name: string; district: string | null; events: number; sessions: number; studentsPresent: number }>();
  for (const ev of events) {
    const cur = schoolMap.get(ev.schoolId) || {
      schoolId: ev.schoolId,
      name: ev.School.name,
      district: ev.School.District?.name || null,
      events: 0,
      sessions: 0,
      studentsPresent: 0,
    };
    cur.events++;
    schoolMap.set(ev.schoolId, cur);
  }
  for (const s of sessions) {
    const cur = schoolMap.get(s.Event.schoolId);
    if (cur) cur.sessions++;
  }

  const subjectBreakdown: Record<string, number> = {};
  for (const s of sessions) {
    subjectBreakdown[s.Experiment.subject] = (subjectBreakdown[s.Experiment.subject] || 0) + 1;
  }

  const summary = {
    reportDate: startDate,
    endDate,
    kind,
    totalEvents: events.length,
    completedEvents,
    totalSessions: sessions.length,
    studentsPresent,
    teachersPresent,
    gamesPlayed: games.length,
    quizAttempts: quizzes.length,
    feedbackCount: feedback.length,
    certificatesIssued: certificates.length,
    avgQuizPercent,
    avgGameScore,
    avgFeedbackRating,
    schoolsReached: schoolMap.size,
  };

  const data = {
    timezone: 'Asia/Kolkata',
    period: { startDate, endDate, start: periodStart.toISOString(), end: periodEnd.toISOString() },
    summary,
    schools: [...schoolMap.values()],
    experimentsBySubject: subjectBreakdown,
    events: events.map(e => ({ id: e.id, title: e.title, schoolName: e.School.name, district: e.School.District?.name || null, status: e.status, eventDate: e.eventDate?.toISOString() || null })),
    sessions: sessions.map(s => ({ id: s.id, eventTitle: s.Event.title, schoolName: s.Event.School.name, experiment: s.Experiment.title, subject: s.Experiment.subject, durationMinutes: s.durationMinutes, effectiveness: s.effectiveness, studentsParticipated: s.studentsParticipated })),
    games: games.map(g => ({ id: g.id, game: g.Game.title, subject: g.Game.subject, score: g.score, xpEarned: g.xpEarned, createdAt: g.createdAt.toISOString() })),
    quizzes: quizzes.map(q => ({ id: q.id, score: q.score, maxScore: q.maxScore, accuracy: q.accuracy, createdAt: q.createdAt.toISOString() })),
    feedback: feedback.map(f => ({ id: f.id, role: f.userRole, rating: f.rating, createdAt: f.createdAt.toISOString() })),
    certificates: certificates.map(c => ({ id: c.id, publicCode: c.publicCode, title: c.title, issuedAt: c.issuedAt.toISOString() })),
  };

  const reportKey = buildDatewiseKey(kind, startDate, endDate, input.schoolId, input.districtId);
  const reportDateObj = new Date(`${startDate}T00:00:00.000Z`);

  return prisma.datewiseReport.upsert({
    where: { reportKey },
    create: {
      reportDate: reportDateObj,
      kind,
      reportKey,
      periodStart,
      periodEnd,
      schoolId: input.schoolId || null,
      districtId: input.districtId || null,
      regionId: input.regionId || null,
      totalEvents: events.length,
      completedEvents,
      totalSessions: sessions.length,
      studentsPresent,
      teachersPresent,
      gamesPlayed: games.length,
      quizAttempts: quizzes.length,
      feedbackCount: feedback.length,
      certificatesIssued: certificates.length,
      avgQuizPercent,
      avgGameScore,
      avgFeedbackRating,
      summary: summary as Prisma.InputJsonValue,
      data: data as unknown as Prisma.InputJsonValue,
      generatedById: input.generatedById || null,
    },
    update: {
      totalEvents: events.length,
      completedEvents,
      totalSessions: sessions.length,
      studentsPresent,
      teachersPresent,
      gamesPlayed: games.length,
      quizAttempts: quizzes.length,
      feedbackCount: feedback.length,
      certificatesIssued: certificates.length,
      avgQuizPercent,
      avgGameScore,
      avgFeedbackRating,
      summary: summary as Prisma.InputJsonValue,
      data: data as unknown as Prisma.InputJsonValue,
      generatedById: input.generatedById || null,
    },
    include: {
      School: { select: { id: true, name: true } },
      District: { select: { id: true, name: true } },
      Region: { select: { id: true, name: true } },
    },
  });
}

export function datewiseReportCsv(row: any): string {
  const data = (row.data || {}) as any;
  const rows: unknown[][] = [
    ['section', 'key', 'value', 'detail'],
    ['report', 'reportDate', row.reportDate instanceof Date ? row.reportDate.toISOString().slice(0, 10) : row.reportDate],
    ['report', 'kind', row.kind],
    ['report', 'reportKey', row.reportKey],
    ['summary', 'totalEvents', row.totalEvents],
    ['summary', 'completedEvents', row.completedEvents],
    ['summary', 'totalSessions', row.totalSessions],
    ['summary', 'studentsPresent', row.studentsPresent],
    ['summary', 'teachersPresent', row.teachersPresent],
    ['summary', 'gamesPlayed', row.gamesPlayed],
    ['summary', 'quizAttempts', row.quizAttempts],
    ['summary', 'feedbackCount', row.feedbackCount],
    ['summary', 'certificatesIssued', row.certificatesIssued],
    ['summary', 'avgQuizPercent', row.avgQuizPercent ?? ''],
    ['summary', 'avgGameScore', row.avgGameScore ?? ''],
    ['summary', 'avgFeedbackRating', row.avgFeedbackRating ?? ''],
  ];
  for (const s of data.schools || []) rows.push(['school', s.name, s.events, `district=${s.district || ''} sessions=${s.sessions}`]);
  for (const e of data.events || []) rows.push(['event', e.title, e.status, `${e.schoolName} ${e.eventDate || ''}`]);
  for (const s of data.sessions || []) rows.push(['session', s.experiment, s.subject, `${s.schoolName} duration=${s.durationMinutes || ''} eff=${s.effectiveness || ''}`]);
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}

