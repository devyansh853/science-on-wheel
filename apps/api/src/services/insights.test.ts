import test from 'node:test';
import assert from 'node:assert/strict';
import { demandForecast, insightPeriod, pairedOutcomes, prioritizeSchool, teacherMatch, type OutcomeRow } from './insightsHelpers.js';
import { aggregateReport, reportCsv, type ReportInput } from './reporting.js';

const now = new Date('2024-07-15T12:00:00Z');
const reviewedAt = new Date('2024-06-20Z');
const row = (patch: Partial<OutcomeRow> = {}): OutcomeRow => ({ participantId: 'one', eventId: 'visit', phase: 'PRE_VISIT', score: 5, maxScore: 10, reviewedAt, ...patch });
test('daily leap date and annual IST intervals are exact and invalid periods reject', () => {
  const day = insightPeriod({ period: 'DAILY', date: '2024-02-29' }, now);
  assert.equal(day.start.toISOString(), '2024-02-28T18:30:00.000Z');
  assert.equal(day.end.toISOString(), '2024-02-29T18:30:00.000Z');
  const year = insightPeriod({ period: 'ANNUAL', year: '2023' }, now);
  assert.equal(year.start.toISOString(), '2022-12-31T18:30:00.000Z');
  assert.equal(year.end.toISOString(), '2023-12-31T18:30:00.000Z');
  assert.equal(insightPeriod({ period: 'ANNUAL', year: '2024' }, now).end, now);
  assert.equal(insightPeriod({ period: 'DAILY', date: '2024-07-15' }, now).isPartial, true);
  for (const input of [{ period: 'DAILY', date: '2023-02-29' }, { period: 'DAILY', date: '2024-04-31' }, { period: 'ANNUAL', year: '2025' }, { period: 'DAILY', date: '2024-13-01' }, { period: 'ANNUAL', year: 2024 }, { period: 'WEEKLY' }]) assert.throws(() => insightPeriod(input, now));
});
test('paired outcomes require same participant/event, reviewed valid scores and both phases', () => {
  const result = pairedOutcomes([row(), row({ phase: 'POST_VISIT', score: 8 }), row({ participantId: 'two', phase: 'POST_VISIT', score: 10 }), row({ eventId: 'other', phase: 'POST_VISIT' }), row({ reviewedAt: null }), row({ maxScore: 0 }), row({ score: 11 }), row({ eventId: null }), row({ phase: 'PRACTICE' })]);
  assert.equal(result.pairs, 1); assert.equal(result.prePercent, 50); assert.equal(result.postPercent, 80); assert.equal(result.changePoints, 30); assert.equal(result.unmatchedParticipantEvents, 2); assert.equal(result.validReviews, 4);
  assert.equal(pairedOutcomes([]).changePoints, null);
});
test('pair means normalize different maxima and weight pairs equally, retaining zero', () => {
  const result = pairedOutcomes([row({ score: 0 }), row({ phase: 'POST_VISIT', score: 10 }), row({ phase: 'POST_VISIT', score: 20, maxScore: 20 }), row({ participantId: 'two', score: 50, maxScore: 100 }), row({ participantId: 'two', phase: 'POST_VISIT', score: 10, maxScore: 20 })]);
  assert.equal(result.pairs, 2); assert.equal(result.prePercent, 25); assert.equal(result.postPercent, 75); assert.equal(result.changePoints, 50);
});
test('forecast gates incomplete recent history, excludes current month, accepts confirmed zero buckets', () => {
  assert.equal(demandForecast([], now).estimate, null);
  const sample = [{ month: '2024-04', requests: 0 }, { month: '2024-05', requests: 6 }, { month: '2024-06', requests: 12 }, { month: '2024-07', requests: 900 }];
  const result = demandForecast(sample, now);
  assert.equal(result.estimate, 6); assert.equal(result.targetMonth, '2024-08'); assert.equal(result.knownMonths, 3); assert.equal(result.meanAbsoluteError, null);
  assert.equal(demandForecast(sample.filter(b => b.month !== '2024-05'), now).estimate, null);
  assert.equal(demandForecast(sample.map(b => b.month === '2024-06' ? { ...b, requests: -1 } : b), now).estimate, null);
});
test('rolling backtest matches two-month horizon and does not leak the skipped or target month', () => {
  const history = [{ month: '2024-02', requests: 3 }, { month: '2024-03', requests: 6 }, { month: '2024-04', requests: 9 }, { month: '2024-05', requests: 100 }, { month: '2024-06', requests: 12 }];
  const result = demandForecast(history, now);
  assert.equal(result.backtestWindows, 1); assert.equal(result.meanAbsoluteError, 6);
  assert.equal(demandForecast(history.slice(1), now).backtestWindows, 0);
  assert.equal(demandForecast(history.map(b => ({ ...b, requests: 0 })), now).meanAbsoluteError, 0);
});
test('school ranking publishes missing evidence and calculates support score from actual records', () => {
  const base = { school: 'School', participants: 100, present: 0, attendanceRecords: 0, completedEvents: 0, requestedEvents: 0, outcome: pairedOutcomes([]) };
  const empty = prioritizeSchool(base); assert.equal(empty.score, 0); assert.equal(empty.evidenceCoverage, 0); assert.equal(empty.attendanceGap, null);
  const paired = pairedOutcomes([1, 2, 3].flatMap(id => [row({ participantId: String(id), score: 2 }), row({ participantId: String(id), phase: 'POST_VISIT', score: 5 })]));
  const ranked = prioritizeSchool({ ...base, present: 5, attendanceRecords: 10, completedEvents: 1, requestedEvents: 1, outcome: paired });
  assert.equal(ranked.score, 50); assert.equal(ranked.evidenceCoverage, 100); assert.equal(ranked.priority, 'HIGH');
  assert.equal(prioritizeSchool({ ...base, outcome: pairedOutcomes([row(), row({ phase: 'POST_VISIT' })]) }).learningGap, null);
});
test('teacher suggestions use TEACHER cohort subject/school matching without promises', () => {
  assert.deepEqual(teacherMatch({ schoolName: ' School A ', subject: 'physics' }, { schoolName: 'school a', subjects: ['Physics'] }), { sameSchool: true, subjectMatch: true, score: 100 });
  assert.equal(teacherMatch({ schoolName: 'B', subject: 'Chemistry' }, { schoolName: 'A', subjects: ['Physics'] }).score, 0);
  assert.equal(teacherMatch({ schoolName: 'A', subject: null }, { schoolName: 'A', subjects: [] }).score, 40);
});
test('daily/annual report override retains legacy metrics/export and excludes exact end', () => {
  const period = insightPeriod({ period: 'DAILY', date: '2024-02-29' }, now);
  const input: ReportInput = { users: [], games: [], quizzes: [], feedback: [], activity: [], events: [{ createdAt: period.start, updatedAt: period.start, status: 'COMPLETED' }, { createdAt: period.end, updatedAt: period.end, status: 'COMPLETED' }], experiments: [], trackingStartedAt: null };
  const result = aggregateReport(input, period.month, now, period);
  assert.equal(result.period.label, 'Daily'); assert.equal(result.metrics.visitsTotal, 1); assert.equal(result.metrics.completedVisits, 1); assert.match(reportCsv(result), /2024-02-29/);
  const annual = insightPeriod({ period: 'ANNUAL', year: '2024' }, now);
  assert.equal(aggregateReport(input, annual.month, now, annual).metrics.visitsTotal, 2);
});
