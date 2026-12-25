import type { Prisma } from '@prisma/client';
import { average, csvCell, inPeriod, missingMonths, monthOf, monthPeriod, schoolIdentity, TIMEZONE } from './reportHelpers.js';

type ReportUser = {
  id: string;
  name?: string;
  schoolId?: string | null;
  schoolName: string | null;
  district: string | null;
  udiseCode: string | null;
  createdAt: Date;
  isActive: boolean;
  role: 'USER' | 'ADMIN';
  accountType?: 'SCHOOL' | 'STUDENT';
};
type Ratings = {
  userId: string;
  createdAt: Date;
  overallRating: number;
  gamesRating: number | null;
  quizRating: number | null;
  experimentRating: number | null;
  experimentOrgRating: number | null;
  staffStudentRating: number | null;
  equipmentAvailable: string | null;
};
type ReportParticipant = { id: string; name: string; kind: 'STUDENT' | 'TEACHER'; schoolName: string; grade: string | null; section: string | null; subject: string | null; isActive: boolean; createdAt: Date };

export interface ReportInput {
  users: ReportUser[];
  games: Array<{ id?: string; userId: string; gameId?: string; score: number; xpEarned?: number; timeSpentSec?: number; createdAt: Date; gameTitle?: string; gameSlug?: string }>;
  quizzes: Array<{ id?: string; userId: string; score: number; total: number; createdAt: Date; subject?: string }>;
  feedback: Array<Ratings & { id?: string; eventId?: string | null; schoolName?: string | null; respondentRole?: string; comments?: string | null }>;
  activity: Array<{ userId: string | null; sessionId: string; kind: string; path: string | null; createdAt: Date }>;
  events: Array<{ id?: string; title?: string | null; schoolName?: string | null; district?: string | null; scheduledDate?: Date | null; createdAt: Date; updatedAt: Date; status: string }>;
  experiments: Array<{ createdAt: Date; updatedAt: Date; isActive: boolean }>;
  participants?: ReportParticipant[];
  attendance?: Array<{ id: string; eventId: string; participantId: string; status: string; recordedAt: Date; eventTitle?: string; participant?: ReportParticipant }>;
  sessions?: Array<{ id: string; eventId: string; experimentId: string; createdAt: Date; durationMins: number | null; effectiveness: number | null; participantNote: string | null; eventTitle?: string; experimentName?: string; subject?: string; participants?: ReportParticipant[] }>;
  generatedByName?: string | null;
  trackingStartedAt: Date | null;
}

const unique = (values: (string | null)[]) => new Set(values.filter((v): v is string => Boolean(v)));
const validRating = (value: number | null): value is number => value !== null && value >= 1 && value <= 5;

function publicPath(path: string | null): string {
  const route = (path || '/').split(/[?#]/)[0];
  if (['/user/education', '/user/engagement', '/admin/education', '/admin/engagement', '/admin/insights', '/verify'].includes(route)) return route;
  if (/^\/user(?:\/(?:school-registration|coordinators|info|events|visits|status|experiments|games|quiz|feedback|profile))?$/.test(route) || /^\/admin(?:\/(?:users|experiments|games|events|quizzes|feedback|reports))?$/.test(route) || ['/login/user', '/login/admin'].includes(route)) return route;
  const segment = (path || '/').split(/[?#]/)[0].split('/').filter(Boolean)[0] || '';
  return ['', 'dashboard', 'admin', 'games', 'quiz', 'experiments', 'events', 'feedback', 'profile', 'learning', 'login', 'register', 'reports', 'notifications'].includes(segment) ? `/${segment}` : '/other';
}

export function aggregateReport(input: ReportInput, month: string, now = new Date(), periodOverride?: { start: Date; end: Date; isPartial: boolean; label: string }) {
  const period = periodOverride || monthPeriod(month, now);
  const within = (row: { createdAt: Date }) => inPeriod(row.createdAt, period.start, period.end);
  const users = input.users.filter(u => u.createdAt < period.end && u.role === 'USER');
  const ids = new Set(users.map(u => u.id));
  const games = input.games.filter(g => within(g) && ids.has(g.userId));
  const quizzes = input.quizzes.filter(q => within(q) && ids.has(q.userId));
  const feedback = input.feedback.filter(f => within(f) && ids.has(f.userId));
  const activity = input.activity.filter(within);
  const learnerActivity = activity.filter(a => a.userId && ids.has(a.userId));
  const active = unique([...learnerActivity.map(a => a.userId), ...games.map(g => g.userId), ...quizzes.map(q => q.userId), ...feedback.map(f => f.userId)]);
  const quizAverage = (rows: typeof quizzes) => average(rows.filter(q => q.total > 0).map(q => (100 * q.score) / q.total));
  const groups = new Map<string, ReportUser[]>();
  for (const user of users) {
    const key = schoolIdentity(user);
    groups.set(key, [...(groups.get(key) || []), user]);
  }
  const schools = [...groups]
    .map(([key, accounts]) => {
      const memberIds = new Set(accounts.map(u => u.id));
      const gs = games.filter(g => memberIds.has(g.userId));
      const qs = quizzes.filter(q => memberIds.has(q.userId));
      const fs = feedback.filter(f => memberIds.has(f.userId));
      const gamePlayers = unique(gs.map(g => g.userId)).size;
      const engaged = accounts.filter(u => active.has(u.id)).length;
      const validQuizzes = qs.filter(q => q.total > 0);
      const enough = validQuizzes.length >= 5 && unique(validQuizzes.map(q => q.userId)).size >= 3;
      const quizPercent = quizAverage(qs);
      const participationPercent = Math.round((engaged / accounts.length) * 10000) / 100;
      const status: 'strong' | 'needs-support' | 'developing' | 'insufficient-data' = !enough ? 'insufficient-data' : quizPercent! < 50 ? 'needs-support' : quizPercent! >= 75 && participationPercent >= 50 ? 'strong' : 'developing';
      return {
        key,
        name: accounts[0].schoolName?.trim() || 'Unspecified school',
        district: accounts[0].district?.trim() || 'Unspecified district',
        accounts: accounts.length,
        activeUsers: engaged,
        gamePlayers,
        gameAttempts: gs.length,
        averageGameScore: average(gs.map(g => g.score)),
        quizAttempts: qs.length,
        averageQuizPercent: quizPercent,
        feedbackCount: fs.length,
        averageFeedbackRating: average(fs.map(f => f.overallRating).filter(validRating)),
        participationPercent,
        status,
        reason: !enough
          ? `Insufficient evidence: ${validQuizzes.length} valid quiz attempts from ${unique(validQuizzes.map(q => q.userId)).size} learners; at least 5 attempts and 3 learners required.`
          : `Quiz mean ${quizPercent}% across ${validQuizzes.length} valid attempts; participation ${participationPercent}% of ${accounts.length} registered accounts.`,
      };
    })
    .sort((a, b) => a.key.localeCompare(b.key));
  const pageMap = new Map<string, { views: number; visitors: Set<string> }>();
  for (const event of activity.filter(a => a.kind === 'PAGE_VIEW')) {
    const path = publicPath(event.path);
    const row = pageMap.get(path) || { views: 0, visitors: new Set<string>() };
    row.views++;
    row.visitors.add(event.userId ? `user:${event.userId}` : `session:${event.sessionId}`);
    pageMap.set(path, row);
  }
  const service = (name: string, values: (number | null)[]) => {
    const ratings = values.filter(validRating);
    return { name, rating: average(ratings), responses: ratings.length };
  };
  const services = [
    service('Games', feedback.map(f => f.gamesRating)),
    service('Quiz', feedback.map(f => f.quizRating)),
    service('Experiments', feedback.map(f => f.experimentRating ?? f.experimentOrgRating)),
    service('Staff', feedback.map(f => f.staffStudentRating)),
    { name: 'Equipment availability (categorical)', rating: null, responses: feedback.filter(f => Boolean(f.equipmentAvailable?.trim())).length },
  ];
  const events = input.events.filter(within);
  const knownStatus = events.filter(e => e.updatedAt < period.end);
  const logins = learnerActivity.filter(a => a.kind === 'LOGIN');
  const recommendations: { priority: 'high' | 'medium' | 'low'; title: string; evidence: string; action: string }[] = [];
  for (const school of schools.filter(s => s.status === 'needs-support').slice(0, 10)) {
    recommendations.push({ priority: 'high', title: `Review learning support: ${school.name}`, evidence: school.reason, action: 'Review quiz concepts with the school and repeat a short formative assessment after teaching support.' });
  }
  if (!recommendations.length) {
    recommendations.push({ priority: 'low', title: 'Continue monitoring', evidence: `${quizzes.length} quiz attempts and ${feedback.length} feedback responses recorded.`, action: 'Continue collecting representative evidence across Maharashtra divisions.' });
  }
  const reportParticipants = (input.participants || []).filter(p => p.createdAt < period.end);
  const attendance = (input.attendance || []).filter(a => inPeriod(a.recordedAt, period.start, period.end));
  const sessions = (input.sessions || []).filter(s => inPeriod(s.createdAt, period.start, period.end));
  const participantCount = (kind: 'STUDENT' | 'TEACHER') => new Set(reportParticipants.filter(p => p.kind === kind).map(p => p.id)).size;
  const participating = (kind: 'STUDENT' | 'TEACHER') => new Set(attendance.filter(a => a.participant?.kind === kind).map(a => a.participantId)).size;
  const attendanceSummary = { total: attendance.length, present: attendance.filter(a => a.status === 'PRESENT').length, absent: attendance.filter(a => a.status === 'ABSENT').length, excused: attendance.filter(a => a.status === 'EXCUSED').length };
  const evidence = {
    accounts: users.map(u => ({ id: u.id, name: u.name, accountType: u.accountType, school: u.schoolName || 'Unspecified school', district: u.district || 'Unspecified district', udiseCode: u.udiseCode, status: u.isActive ? 'Active' : 'Inactive', createdAt: u.createdAt.toISOString() })),
    games: games.map(g => ({ id: g.id || '', userId: g.userId, game: g.gameTitle || g.gameSlug || g.gameId || 'Unspecified game', score: g.score, xpEarned: g.xpEarned ?? 0, timeSpentSec: g.timeSpentSec ?? 0, createdAt: g.createdAt.toISOString() })),
    quizzes: quizzes.map(q => ({ id: q.id || '', userId: q.userId, subject: q.subject || 'Unspecified', score: q.score, total: q.total, percent: q.total > 0 ? Math.round((q.score / q.total) * 10000) / 100 : null, createdAt: q.createdAt.toISOString() })),
    feedback: feedback.map(f => ({ id: f.id || '', userId: f.userId, role: f.respondentRole || 'STUDENT', overallRating: f.overallRating, comments: f.comments ? '[Written feedback available in protected workspace]' : 'No written comment', createdAt: f.createdAt.toISOString() })),
    visits: events.map(e => ({ id: e.id || '', title: e.title || 'Unnamed visit', school: e.schoolName || 'Unspecified school', district: e.district || '', scheduledDate: e.scheduledDate?.toISOString() || null, status: e.status, requestedAt: e.createdAt.toISOString(), updatedAt: e.updatedAt.toISOString() })),
    attendance: attendance.map(a => ({ id: a.id, eventId: a.eventId, eventTitle: a.eventTitle || 'Unnamed visit', participantId: a.participantId, participantName: a.participant?.name || 'Unnamed participant', kind: a.participant?.kind || 'STUDENT', status: a.status, recordedAt: a.recordedAt.toISOString() })),
    sessions: sessions.map(s => ({ id: s.id, eventId: s.eventId, eventTitle: s.eventTitle || 'Unnamed visit', experimentId: s.experimentId, experimentName: s.experimentName || 'Unnamed experiment', subject: s.subject || 'Unspecified', durationMins: s.durationMins, effectiveness: s.effectiveness, participantCount: s.participants?.length || 0, participants: (s.participants || []).map(p => ({ id: p.id, name: p.name, kind: p.kind, grade: p.grade, section: p.section })), createdAt: s.createdAt.toISOString() })),
  };
  return {
    schemaVersion: 2 as const,
    title: `Science on Wheel — ${month}`,
    timezone: TIMEZONE,
    period: { month, start: period.start.toISOString(), end: period.end.toISOString(), isPartial: period.isPartial, ...(periodOverride ? { label: periodOverride.label } : {}) },
    generatedAt: now.toISOString(),
    metrics: {
      registeredUsers: users.length,
      newUsers: users.filter(within).length,
      studentAccounts: users.filter(u => u.accountType === 'STUDENT').length,
      schoolAccounts: users.filter(u => u.accountType === 'SCHOOL').length,
      loginEvents: logins.length,
      uniqueLoggedInUsers: unique(logins.map(a => a.userId)).size,
      activeUsers: active.size,
      gamePlayers: unique(games.map(g => g.userId)).size,
      gameAttempts: games.length,
      averageGameScore: average(games.map(g => g.score)),
      quizAttempts: quizzes.length,
      averageQuizPercent: quizAverage(quizzes),
      feedbackCount: feedback.length,
      averageFeedbackRating: average(feedback.map(f => f.overallRating).filter(validRating)),
      pageViews: activity.filter(a => a.kind === 'PAGE_VIEW').length,
      visitsTotal: events.length,
      completedVisits: knownStatus.filter(e => e.status === 'COMPLETED').length,
      pendingRequests: knownStatus.filter(e => e.status === 'REQUESTED').length,
      experimentsActive: input.experiments.filter(e => e.createdAt < period.end && e.isActive).length,
    },
    schools,
    pages: [...pageMap].map(([path, row]) => ({ path, views: row.views, uniqueVisitors: row.visitors.size })).sort((a, b) => b.views - a.views),
    services,
    recommendations,
    evidence,
    cover: {
      reportNumber: `SOW-${month}-${periodOverride ? 'ONDEMAND' : 'MONTHLY'}-${now.getTime().toString(36).slice(-6).toUpperCase()}`,
      reportingPeriod: `${period.start.toISOString()} to ${period.end.toISOString()}`,
      generatedBy: input.generatedByName || 'Science on Wheel administration',
      schools: [...new Set(events.map(e => e.schoolName).filter(Boolean))],
      districts: [...new Set(events.map(e => e.district).filter(Boolean))],
      eventTitles: events.map(e => e.title || 'Unnamed visit'),
      generatedAt: now.toISOString(),
    },
    education: {
      rosteredStudents: participantCount('STUDENT'),
      rosteredTeachers: participantCount('TEACHER'),
      participatingStudents: participating('STUDENT'),
      participatingTeachers: participating('TEACHER'),
      attendance: attendanceSummary,
      sessionCount: sessions.length,
      sessionParticipantCount: sessions.reduce((sum, s) => sum + (s.participants?.length || 0), 0),
      averageSessionDuration: average(sessions.map(s => s.durationMins).filter((x): x is number => x !== null)),
      averageEffectiveness: average(sessions.map(s => s.effectiveness).filter((x): x is number => x !== null)),
    },
    limitations: [
      'Backed directly by Science On Wheels - Master PostgreSQL database.',
      'All periods are Asia/Kolkata half-open intervals [start, end).',
      'Deterministic aggregates, not AI predictions or causal conclusions.',
    ],
    trackingStartedAt: input.trackingStartedAt?.toISOString() || null,
  };
}
export type ReportData = ReturnType<typeof aggregateReport>;

export async function buildReport(month: string, now = new Date(), generatedById?: string): Promise<ReportData> {
  return buildPeriodReport(month, monthPeriod(month, now), now, generatedById);
}

export async function buildPeriodReport(key: string, period: { start: Date; end: Date; isPartial: boolean; label?: string }, now = new Date(), generatedById?: string): Promise<ReportData> {
  const { prisma } = await import('../lib/prisma.js');
  const { toAccountType, toAppRole } = await import('../lib/masterRoles.js');
  const range = { gte: period.start, lt: period.end };

  const [usersRaw, gamesRaw, quizzesRaw, feedbackRaw, activity, eventsRaw, experiments, config, studentsRaw, teachersRaw, attendanceRaw, sessionsRaw, generatedBy] = await Promise.all([
    prisma.user.findMany({ where: { createdAt: { lt: period.end } }, include: { Role: true, School: { include: { District: true } }, District: true } }),
    prisma.gameScore.findMany({ where: { createdAt: range }, include: { Game: { select: { title: true, slug: true } } } }),
    prisma.quizAttempt.findMany({ where: { createdAt: range, userId: { not: null } } }),
    prisma.feedback.findMany({ where: { createdAt: range }, include: { School: { select: { name: true } } } }),
    prisma.activityEvent.findMany({ where: { createdAt: range }, select: { userId: true, sessionId: true, kind: true, path: true, createdAt: true } }),
    prisma.event.findMany({ where: { createdAt: range }, include: { School: { include: { District: true } } } }),
    prisma.experiment.findMany({ where: { createdAt: { lt: period.end } }, select: { createdAt: true, updatedAt: true, isActive: true } }),
    prisma.systemConfig.findUnique({ where: { key: 'analytics.startedAt' } }),
    prisma.student.findMany({ include: { School: { select: { name: true } } } }),
    prisma.teacher.findMany({ include: { School: { select: { name: true } }, User_Teacher_userIdToUser: { select: { name: true } } } }),
    prisma.attendance.findMany({ where: { createdAt: range }, include: { Event: { select: { title: true } }, Student: { include: { School: { select: { name: true } } } }, Teacher: { include: { School: { select: { name: true } } } } } }),
    prisma.experimentSession.findMany({ where: { createdAt: range }, include: { Event: { select: { title: true } }, Experiment: { select: { title: true, subject: true } }, SessionParticipant: { include: { Student: { include: { School: { select: { name: true } } } }, Teacher: { include: { School: { select: { name: true } } } } } } } }),
    generatedById ? prisma.user.findUnique({ where: { id: generatedById }, select: { name: true } }) : Promise.resolve(null),
  ]);

  const users: ReportUser[] = usersRaw.map(u => ({
    id: u.id,
    name: u.name,
    schoolId: u.schoolId,
    schoolName: u.School?.name || null,
    district: u.School?.District?.name || u.District?.name || null,
    udiseCode: u.School?.udiseCode || null,
    createdAt: u.createdAt,
    isActive: u.status === 'ACTIVE',
    role: toAppRole(u.Role.name),
    accountType: toAccountType(u.accountType, u.Role.name),
  }));

  const participants: ReportParticipant[] = [
    ...studentsRaw.map(s => ({ id: s.id, name: s.name, kind: 'STUDENT' as const, schoolName: s.School.name, grade: s.grade, section: s.section, subject: null, isActive: s.isActive, createdAt: s.createdAt })),
    ...teachersRaw.map(t => ({ id: t.id, name: t.name || t.User_Teacher_userIdToUser?.name || 'Teacher', kind: 'TEACHER' as const, schoolName: t.School.name, grade: null, section: null, subject: t.subjectTaught, isActive: t.isActive, createdAt: t.createdAt })),
  ];

  const feedback = feedbackRaw.map(f => {
    const resp = (f.responses && typeof f.responses === 'object') ? (f.responses as Record<string, any>) : {};
    return {
      id: f.id,
      userId: f.userId,
      eventId: f.eventId,
      schoolName: f.School?.name || null,
      respondentRole: resp.respondentRole || (f.userRole === 'SCIENCE_COMMUNICATOR' ? 'STAFF' : f.userRole === 'TEACHER' ? 'TEACHER' : 'STUDENT'),
      comments: f.comments,
      createdAt: f.createdAt,
      overallRating: f.rating,
      gamesRating: typeof resp.gamesRating === 'number' ? resp.gamesRating : null,
      quizRating: typeof resp.quizRating === 'number' ? resp.quizRating : null,
      experimentRating: typeof resp.experimentRating === 'number' ? resp.experimentRating : null,
      experimentOrgRating: typeof resp.experimentOrgRating === 'number' ? resp.experimentOrgRating : null,
      staffStudentRating: typeof resp.staffStudentRating === 'number' ? resp.staffStudentRating : null,
      equipmentAvailable: typeof resp.equipmentAvailable === 'string' ? resp.equipmentAvailable : null,
    };
  });

  const trackingStartedAt = config ? new Date(config.value) : null;
  return aggregateReport(
    {
      users,
      games: gamesRaw.map(g => ({ id: g.id, userId: g.userId, gameId: g.gameId, score: g.score, xpEarned: g.xpEarned, timeSpentSec: g.timeSpentSec, createdAt: g.createdAt, gameTitle: g.Game.title, gameSlug: g.Game.slug })),
      quizzes: quizzesRaw.filter(q => q.userId).map(q => ({ id: q.id, userId: q.userId!, score: q.score, total: q.maxScore, createdAt: q.createdAt })),
      feedback,
      activity,
      events: eventsRaw.map(e => ({ id: e.id, title: e.title, schoolName: e.School.name, district: e.School.District?.name || null, scheduledDate: e.eventDate, createdAt: e.createdAt, updatedAt: e.updatedAt, status: e.status })),
      experiments,
      participants,
      attendance: attendanceRaw.map(a => ({
        id: a.id,
        eventId: a.eventId,
        participantId: a.studentId || a.teacherId || '',
        status: a.isPresent ? 'PRESENT' : 'ABSENT',
        recordedAt: a.createdAt,
        eventTitle: a.Event.title || undefined,
        participant: a.Student
          ? { id: a.Student.id, name: a.Student.name, kind: 'STUDENT', schoolName: a.Student.School.name, grade: a.Student.grade, section: a.Student.section, subject: null, isActive: a.Student.isActive, createdAt: a.Student.createdAt }
          : a.Teacher
            ? { id: a.Teacher.id, name: a.Teacher.name || 'Teacher', kind: 'TEACHER', schoolName: a.Teacher.School.name, grade: null, section: null, subject: a.Teacher.subjectTaught, isActive: a.Teacher.isActive, createdAt: a.Teacher.createdAt }
            : undefined,
      })),
      sessions: sessionsRaw.map(s => ({
        id: s.id,
        eventId: s.eventId,
        experimentId: s.experimentId,
        createdAt: s.createdAt,
        durationMins: s.durationMinutes,
        effectiveness: s.effectiveness,
        participantNote: s.notes,
        eventTitle: s.Event.title || undefined,
        experimentName: s.Experiment.title,
        subject: s.Experiment.subject,
        participants: s.SessionParticipant.map(sp =>
          sp.Student
            ? { id: sp.Student.id, name: sp.Student.name, kind: 'STUDENT' as const, schoolName: sp.Student.School.name, grade: sp.Student.grade, section: sp.Student.section, subject: null, isActive: sp.Student.isActive, createdAt: sp.Student.createdAt }
            : { id: sp.Teacher!.id, name: sp.Teacher!.name || 'Teacher', kind: 'TEACHER' as const, schoolName: sp.Teacher!.School.name, grade: null, section: null, subject: sp.Teacher!.subjectTaught, isActive: sp.Teacher!.isActive, createdAt: sp.Teacher!.createdAt }
        ),
      })),
      generatedByName: generatedBy?.name,
      trackingStartedAt: trackingStartedAt && !Number.isNaN(trackingStartedAt.getTime()) ? trackingStartedAt : null,
    },
    key,
    now,
    period.label ? { ...period, label: period.label } : undefined
  );
}

export const metadataSelect = { id: true, month: true, kind: true, periodStart: true, periodEnd: true, createdAt: true } as const;

function mapSnapshot(r: any) {
  return { ...r, generatedAt: r.createdAt };
}

export async function pendingReportMonths(now = new Date()) {
  const { prisma } = await import('../lib/prisma.js');
  const [user, game, quiz, feedback, activity, event, experiment, config, snapshots] = await Promise.all([
    prisma.user.aggregate({ _min: { createdAt: true } }),
    prisma.gameScore.aggregate({ _min: { createdAt: true } }),
    prisma.quizAttempt.aggregate({ _min: { createdAt: true } }),
    prisma.feedback.aggregate({ _min: { createdAt: true } }),
    prisma.activityEvent.aggregate({ _min: { createdAt: true } }),
    prisma.event.aggregate({ _min: { createdAt: true } }),
    prisma.experiment.aggregate({ _min: { createdAt: true } }),
    prisma.systemConfig.findUnique({ where: { key: 'analytics.startedAt' } }),
    prisma.reportSnapshot.findMany({ where: { kind: 'MONTHLY' }, select: { month: true } }),
  ]);
  const times = [user, game, quiz, feedback, activity, event, experiment]
    .map(r => r._min.createdAt)
    .concat(config ? new Date(config.value) : null)
    .filter((v): v is Date => v !== null && !Number.isNaN(v.getTime()));
  return missingMonths(times.length ? new Date(Math.min(...times.map(d => d.getTime()))) : null, now, snapshots.map(s => s.month));
}

export async function createReport(month: string, generatedById: string, kind: 'MONTHLY' | 'ON_DEMAND', now = new Date()) {
  const { prisma } = await import('../lib/prisma.js');
  const data = await buildReport(month, now, generatedById);
  const created = await prisma.reportSnapshot.create({
    data: {
      month,
      kind,
      periodStart: new Date(data.period.start),
      periodEnd: new Date(data.period.end),
      createdAt: now,
      generatedById,
      autoKey: kind === 'MONTHLY' ? `MONTHLY:${month}` : null,
      data: data as Prisma.InputJsonValue,
    },
    select: { ...metadataSelect, data: true },
  });
  return mapSnapshot(created);
}

export async function catchUpReports(generatedById: string, now = new Date()) {
  const { Prisma } = await import('@prisma/client');
  const pending = await pendingReportMonths(now);
  let created = 0;
  for (const month of pending.months) {
    try { await createReport(month, generatedById, 'MONTHLY', now); created++; }
    catch (error) { if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error; }
  }
  return { created, pendingMonths: (await pendingReportMonths(now)).pendingMonths };
}

export function reportCsv(data: ReportData): string {
  const rows: unknown[][] = [['section', 'metric / key', 'value / name', 'detail']];
  rows.push(['report', 'month', data.period.month], ['report', 'timezone', data.timezone], ['report', 'periodStart', data.period.start], ['report', 'periodEnd', data.period.end], ['report', 'generatedAt', data.generatedAt]);
  if (data.period.label) rows.push(['report', 'periodLabel', data.period.label]);
  for (const [key, value] of Object.entries(data.metrics)) rows.push(['metrics', key, value]);
  for (const school of data.schools) for (const [key, value] of Object.entries(school)) rows.push(['school', school.key, key, value]);
  for (const page of data.pages) rows.push(['page', page.path, page.views, `unique visitors: ${page.uniqueVisitors}`]);
  for (const service of data.services) rows.push(['service', service.name, service.rating, `responses: ${service.responses}`]);
  for (const rec of data.recommendations) rows.push(['recommendation', rec.priority, rec.title, `${rec.evidence} ${rec.action}`]);
  for (const limitation of data.limitations) rows.push(['limitation', '', limitation]);
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
export { monthOf, monthPeriod, mapSnapshot };
