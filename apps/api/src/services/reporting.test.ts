import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateReport, reportCsv, type ReportInput } from './reporting.js';
import { csvCell, inPeriod, missingMonths, monthOf, monthPeriod, schoolIdentity } from './reportHelpers.js';

const now = new Date('2024-03-15T12:00:00Z');
const empty = (): ReportInput => ({ users: [], games: [], quizzes: [], feedback: [], activity: [], events: [], experiments: [], trackingStartedAt: null });
const user = (id: string, patch: Partial<ReportInput['users'][number]> = {}): ReportInput['users'][number] => ({ id, role: 'USER', schoolName: 'School', district: 'District', udiseCode: '123', isActive: true, createdAt: new Date('2024-01-01Z'), ...patch });
const during = new Date('2024-02-15T00:00:00Z');

test('Kolkata leap February has exact half-open boundaries', () => {
  const p = monthPeriod('2024-02', now);
  assert.equal(p.start.toISOString(), '2024-01-31T18:30:00.000Z');
  assert.equal(p.end.toISOString(), '2024-02-29T18:30:00.000Z');
  assert.equal(inPeriod(p.start, p.start, p.end), true);
  assert.equal(inPeriod(new Date(p.end.getTime() - 1), p.start, p.end), true);
  assert.equal(inPeriod(p.end, p.start, p.end), false);
  assert.equal(monthOf(p.end), '2024-03');
});
test('midmonth uses now, future and malformed months reject', () => {
  assert.equal(monthPeriod('2024-03', now).end, now);
  assert.equal(monthPeriod('2024-03', now).isPartial, true);
  for (const month of ['2024-04', '2024-13', '2024-2', '0000-01']) assert.throws(() => monthPeriod(month, now));
});
test('bounded catch-up skips stored months and reports full pending count', () => {
  const pending = missingMonths(new Date('1900-01-01Z'), now, ['1900-01', '1900-02', '1900-02']);
  assert.equal(pending.months.length, 24);
  assert.equal(pending.months[0], '1900-03');
  assert.equal(pending.pendingMonths, 1490 - 2);
  assert.deepEqual(missingMonths(null, now, []), { months: [], pendingMonths: 0 });
  assert.deepEqual(missingMonths(new Date('2024-03-01Z'), now, []), { months: [], pendingMonths: 0 });
});
test('school identity prefers UDISE then normalized name and district', () => {
  assert.equal(schoolIdentity(user('1')), schoolIdentity(user('2', { schoolName: 'Renamed' })));
  assert.equal(schoolIdentity(user('1', { udiseCode: null, schoolName: ' SCHOOL  One ' })), schoolIdentity(user('2', { udiseCode: null, schoolName: 'school one', district: ' DISTRICT ' })));
  assert.notEqual(schoolIdentity(user('1', { udiseCode: null })), schoolIdentity(user('2', { udiseCode: null, district: 'Other' })));
});
test('empty and low-sample reports say insufficient, never zero-fill averages', () => {
  const report = aggregateReport(empty(), '2024-02', now);
  assert.equal(report.metrics.averageGameScore, null);
  assert.equal(report.metrics.averageQuizPercent, null);
  assert.equal(report.metrics.averageFeedbackRating, null);
  assert.match(report.recommendations[0].title, /sufficient/);
  const input = empty(); input.users = [user('1')]; input.quizzes = [{ userId: '1', score: 10, total: 10, createdAt: during }];
  assert.equal(aggregateReport(input, '2024-02', now).schools[0].status, 'insufficient-data');
});
test('historical aggregation excludes exact end and future data, retains inactive denominators', () => {
  const input = empty(), end = monthPeriod('2024-02', now).end;
  input.users = [user('1'), user('2', { isActive: false }), user('future', { createdAt: end }), user('admin', { role: 'ADMIN' })];
  input.games = [{ userId: '1', score: 30, createdAt: during }, { userId: '1', score: 100, createdAt: end }, { userId: 'admin', score: 100, createdAt: during }];
  input.activity = [{ userId: '1', sessionId: 'one', kind: 'LOGIN', path: null, createdAt: during }, { userId: '1', sessionId: 'one', kind: 'LOGIN', path: null, createdAt: end }];
  input.events = [{ createdAt: during, updatedAt: end, status: 'COMPLETED' }];
  const report = aggregateReport(input, '2024-02', now);
  assert.equal(report.metrics.registeredUsers, 2);
  assert.equal(report.metrics.gameAttempts, 1);
  assert.equal(report.metrics.averageGameScore, 30);
  assert.equal(report.metrics.loginEvents, 1);
  assert.equal(report.metrics.visitsTotal, 1);
  assert.equal(report.metrics.completedVisits, 0);
  assert.equal(report.schools[0].participationPercent, 50);
  assert.match(report.limitations.join(' '), /1 currently inactive/);
});
test('performance requires five valid attempts and three distinct learners', () => {
  const input = empty(); input.users = [user('1'), user('2'), user('3')];
  input.quizzes = Array.from({ length: 5 }, (_, i) => ({ userId: String(i % 2 + 1), score: 1, total: 10, createdAt: during }));
  assert.equal(aggregateReport(input, '2024-02', now).schools[0].status, 'insufficient-data');
  input.quizzes[4].userId = '3';
  let report = aggregateReport(input, '2024-02', now);
  assert.equal(report.schools[0].status, 'needs-support');
  assert.equal(report.recommendations[0].priority, 'high');
  input.quizzes[4].total = 0;
  report = aggregateReport(input, '2024-02', now);
  assert.equal(report.schools[0].status, 'insufficient-data');
});
test('exports escape formulas, quotes and untrusted whitespace; page categories omit personal paths', () => {
  for (const value of ['=HYPERLINK("evil")', '+cmd', '-cmd', '@SUM(1)', '  =1', '\t=1', '\r=1']) assert.ok(csvCell(value).startsWith('"\''));
  assert.equal(csvCell('a"b'), '"a""b"');
  const input = empty(); input.users = [user('1', { schoolName: '=FORMULA()' })];
  input.activity = [{ userId: null, sessionId: 'secret', kind: 'PAGE_VIEW', path: '/profile/person@example.com?secret=foo', createdAt: during }];
  const report = aggregateReport(input, '2024-02', now);
  assert.equal(report.pages[0].path, '/profile');
  assert.ok(!JSON.stringify(report).includes('person@example.com'));
  assert.ok(reportCsv(report).includes('"\'=FORMULA()"'));
});
test('current-month cutoff excludes exact generation time and future records', () => {
  const input = empty(); input.users = [user('1')];
  input.games = [{ userId: '1', score: 25, createdAt: new Date(now.getTime() - 1) }, { userId: '1', score: 90, createdAt: now }, { userId: '1', score: 100, createdAt: new Date('2024-03-20Z') }];
  const report = aggregateReport(input, '2024-03', now);
  assert.equal(report.metrics.gameAttempts, 1);
  assert.equal(report.metrics.averageGameScore, 25);
  assert.equal(report.period.end, now.toISOString());
});
test('school aggregates merge identifiers and service ratings omit missing data', () => {
  const input = empty(); input.users = [user('1'), user('2', { schoolName: 'Renamed school' }), user('3', { udiseCode: '456' })];
  const rating = { createdAt: during, overallRating: 4, gamesRating: null, quizRating: 2, experimentRating: null, experimentOrgRating: 3, staffStudentRating: 5, equipmentAvailable: 'Yes' };
  input.feedback = [{ userId: '1', ...rating }, { userId: '2', ...rating, gamesRating: 4, quizRating: null }];
  const report = aggregateReport(input, '2024-02', now);
  assert.equal(report.schools.length, 2);
  assert.equal(report.schools[0].accounts, 2);
  assert.equal(report.schools[0].feedbackCount, 2);
  assert.deepEqual(report.services.find(s => s.name === 'Games'), { name: 'Games', rating: 4, responses: 1 });
  assert.deepEqual(report.services.find(s => s.name === 'Experiments'), { name: 'Experiments', rating: 3, responses: 2 });
  assert.deepEqual(report.services.find(s => s.name.startsWith('Equipment')), { name: 'Equipment availability (categorical)', rating: null, responses: 2 });
});
