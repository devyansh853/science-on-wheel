import { prisma } from '../lib/prisma.js';
import { average, indexMonth, monthIndex, monthOf, monthPeriod } from './reportHelpers.js';
import { demandForecast, normalizeSchool, pairedOutcomes, prioritizeSchool, teacherMatch, type InsightPeriod } from './insightsHelpers.js';

export async function educationEvidence(period: InsightPeriod, now = new Date()) {
  const range = { gte: period.start, lt: period.end };
  const [events, students, teachers, submissions] = await Promise.all([
    prisma.event.findMany({
      where: { OR: [{ eventDate: range }, { eventDate: null, createdAt: range }] },
      include: {
        School: { select: { name: true } },
        Attendance: { select: { studentId: true, teacherId: true, isPresent: true } },
        ExperimentSession: {
          include: {
            Experiment: { select: { subject: true } },
            _count: { select: { SessionParticipant: true } },
          },
        },
      },
    }),
    prisma.student.findMany({ where: { isActive: true, createdAt: { lt: period.end } }, include: { School: { select: { name: true } } } }),
    prisma.teacher.findMany({ where: { isActive: true, createdAt: { lt: period.end } }, include: { School: { select: { name: true } } } }),
    prisma.assignmentSubmission.findMany({
      where: {
        reviewedAt: { not: null, lte: now },
        LearningAssignment: {
          phase: { in: ['PRE', 'POST', 'PRE_VISIT', 'POST_VISIT'] },
          Event: { OR: [{ eventDate: range }, { eventDate: null, createdAt: range }] },
        },
      },
      include: { LearningAssignment: { select: { eventId: true, phase: true, maxScore: true } } },
    }),
  ]);

  const outcomes = submissions.map(s => ({
    participantId: s.studentId || s.teacherId || '',
    score: s.score,
    reviewedAt: s.reviewedAt,
    ...s.LearningAssignment,
  }));

  const names = new Map<string, string>();
  for (const s of students) names.set(normalizeSchool(s.School.name), s.School.name);
  for (const t of teachers) names.set(normalizeSchool(t.School.name), t.School.name);
  for (const e of events) names.set(normalizeSchool(e.School.name), e.School.name);

  const schools = [...names]
    .map(([key, school]) => {
      const visits = events.filter(e => normalizeSchool(e.School.name) === key);
      const ids = new Set(visits.map(e => e.id));
      const attendance = visits.flatMap(e => e.Attendance);
      const participantCount =
        students.filter(s => normalizeSchool(s.School.name) === key).length +
        teachers.filter(t => normalizeSchool(t.School.name) === key).length;
      return prioritizeSchool({
        school,
        participants: participantCount,
        present: attendance.filter(a => a.isPresent).length,
        attendanceRecords: attendance.length,
        completedEvents: visits.filter(e => e.status === 'COMPLETED').length,
        requestedEvents: visits.filter(e => e.status === 'REQUESTED').length,
        outcome: pairedOutcomes(outcomes.filter(o => o.eventId && ids.has(o.eventId))),
      });
    })
    .sort((a, b) => b.score - a.score || a.school.localeCompare(b.school));

  const attendance = events.flatMap(e => e.Attendance);
  const sessions = events.flatMap(e => e.ExperimentSession);
  const ratedSessions = sessions.filter(s => s.effectiveness !== null && s.effectiveness >= 1 && s.effectiveness <= 5);
  const months = [...new Set(events.map(e => monthOf(e.eventDate || e.createdAt)))].sort();
  const trends = months.map(month => {
    const visits = events.filter(e => monthOf(e.eventDate || e.createdAt) === month);
    const ids = new Set(visits.map(e => e.id));
    return {
      month,
      events: visits.length,
      present: visits.flatMap(e => e.Attendance).filter(a => a.isPresent).length,
      outcome: pairedOutcomes(outcomes.filter(o => o.eventId && ids.has(o.eventId))),
    };
  });

  return {
    metrics: {
      events: events.length,
      completedEvents: events.filter(e => e.status === 'COMPLETED').length,
      schoolsObserved: schools.length,
      schoolsWithPresentAttendance: schools.filter(s => s.present > 0).length,
      schoolsWithoutRecordedService: schools.filter(s => !s.completedEvents && !s.present).length,
      attendanceRecords: attendance.length,
      presentVisits: attendance.filter(a => a.isPresent).length,
      uniquePresentParticipants: new Set(attendance.filter(a => a.isPresent).map(a => a.studentId || a.teacherId).filter(Boolean)).size,
      sessions: sessions.length,
      sessionParticipantLinks: sessions.reduce((sum, s) => sum + s._count.SessionParticipant, 0),
      averageEffectiveness: average(ratedSessions.map(s => s.effectiveness!)),
      ratedSessions: ratedSessions.length,
      averageDurationMins: average(sessions.flatMap(s => s.durationMinutes === null ? [] : [s.durationMinutes])),
    },
    outcome: pairedOutcomes(outcomes),
    schools,
    trends,
    formula: 'Priority score = 40 × recorded attendance absence fraction + 40 × (1 − paired post-score / 100) + 20 × requested / max(1, requested + completed).',
    limitations: [
      'Powered directly by Science On Wheels - Master PostgreSQL database.',
      'Descriptive indicators only; small cohorts are not representative.',
    ],
  };
}

export async function buildInsights(month: string, now = new Date()) {
  const period = { ...monthPeriod(month, now), label: 'Monthly' };
  const current = monthIndex(monthOf(now));
  const [education, buckets, upcoming, teachersRaw, catalogue] = await Promise.all([
    educationEvidence(period, now),
    Promise.all(
      Array.from({ length: 12 }, async (_, i) => {
        const m = indexMonth(current - 12 + i);
        const p = monthPeriod(m, now);
        const requests = await prisma.event.count({ where: { createdAt: { gte: p.start, lt: p.end } } });
        return { month: m, requests: requests || null };
      })
    ),
    prisma.event.findMany({
      where: { status: { in: ['REQUESTED', 'CONFIRMED', 'SCHEDULED'] }, OR: [{ eventDate: { gte: now } }, { eventDate: null }] },
      orderBy: [{ eventDate: 'asc' }, { createdAt: 'asc' }],
      take: 50,
      include: {
        School: { select: { name: true } },
        ProgramExperiment: {
          orderBy: { sequence: 'asc' },
          include: { Experiment: { select: { id: true, title: true, subject: true, materials: true, safetyInstructions: true } } },
        },
      },
    }),
    prisma.teacher.findMany({ where: { isActive: true }, include: { School: { select: { name: true } } } }),
    prisma.experiment.findMany({ where: { isActive: true }, orderBy: [{ subject: 'asc' }, { title: 'asc' }], take: 30 }),
  ]);

  const teacherGroups = new Map<string, { school: string; subject: string | null; count: number }>();
  for (const t of teachersRaw) {
    const key = `${t.School.name}|${t.subjectTaught || ''}`;
    const cur = teacherGroups.get(key) || { school: t.School.name, subject: t.subjectTaught, count: 0 };
    cur.count++;
    teacherGroups.set(key, cur);
  }
  const teachers = [...teacherGroups.values()];

  const plans = upcoming.map(event => {
    const subjects = [...new Set(event.ProgramExperiment.map(p => p.Experiment.subject))];
    const candidateGroups = teachers
      .map(t => ({ ...t, ...teacherMatch({ schoolName: t.school, subject: t.subject }, { schoolName: event.School.name, subjects }) }))
      .filter(t => t.subjectMatch || t.sameSchool)
      .sort((a, b) => b.score - a.score || a.school.localeCompare(b.school))
      .slice(0, 5);
    return {
      eventId: event.id,
      title: event.title || `Visit to ${event.School.name}`,
      school: event.School.name,
      scheduledDate: event.eventDate?.toISOString() || null,
      subjects,
      durationMins: event.ProgramExperiment.reduce((sum, p) => sum + p.durationMinutes, 0),
      steps: [
        'Review attendance and paired outcome evidence with the school.',
        'Confirm target grade, learning objectives and a supervised demonstration.',
        'Invite a subject-matched teacher and assign bus/equipment.',
        'Assign PRE practice, record attendance, then review POST work.',
      ],
      activities: event.ProgramExperiment.map(p => ({ name: p.Experiment.title, subject: p.Experiment.subject, targetGrade: p.targetGrade, durationMins: p.durationMinutes, objectives: p.objectives })),
      catalogueOptions: event.ProgramExperiment.length ? [] : catalogue.slice(0, 5).map(c => ({ id: c.id, name: c.title, subject: c.subject, durationMins: c.durationMinutes, classRange: c.targetGradeRange })),
      candidateGroups,
      materials: event.ProgramExperiment.map(p => ({ experiment: p.Experiment.title, text: p.Experiment.materials, safety: p.Experiment.safetyInstructions, quantity: null })),
    };
  });

  return {
    generatedAt: now.toISOString(),
    period: { month, start: period.start.toISOString(), end: period.end.toISOString(), isPartial: period.isPartial },
    education,
    forecast: demandForecast(buckets, now),
    plans,
    planningNotes: [
      'Preview only. No event, programme, participant allocation or inventory is written automatically.',
      'Teacher candidates are aggregated active Teacher profiles matched by subject and school.',
    ],
  };
}
