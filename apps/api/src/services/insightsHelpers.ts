import { average, indexMonth, monthIndex, monthOf, monthPeriod } from './reportHelpers.js';

export type InsightPeriod = { month: string; start: Date; end: Date; isPartial: boolean; label: string };
export function insightPeriod(input: { period?: unknown; date?: unknown; year?: unknown; month?: unknown }, now = new Date()): InsightPeriod {
  if (input.period === 'MONTHLY') {
    if (typeof input.month !== 'string') throw new Error('Choose a month in YYYY-MM format.');
    return { ...monthPeriod(input.month, now), label: 'Monthly' };
  }
  const daily = input.period === 'DAILY';
  if (!daily && input.period !== 'ANNUAL') throw new Error('Period must be DAILY, MONTHLY or ANNUAL.');
  const key = daily ? input.date : input.year;
  if (typeof key !== 'string' || !(daily ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}$/).test(key) || Number(key.slice(0, 4)) < 1900) throw new Error(daily ? 'Use a valid YYYY-MM-DD date.' : 'Use a four-digit year, 1900 or later.');
  const local = new Date(`${daily ? key : `${key}-01-01`}T00:00:00.000Z`);
  if (!Number.isFinite(local.getTime()) || local.toISOString().slice(0, daily ? 10 : 4) !== key) throw new Error('Invalid calendar date.');
  const offset = 330 * 60_000;
  const start = new Date(local.getTime() - offset);
  const closedEnd = new Date((daily ? local.getTime() + 86400_000 : Date.UTC(Number(key) + 1, 0, 1)) - offset);
  if (start > now) throw new Error('Future periods cannot be reported.');
  return { month: key, start, end: closedEnd > now ? now : closedEnd, isPartial: closedEnd > now, label: daily ? 'Daily' : 'Annual' };
}

export type OutcomeRow = { participantId: string; eventId: string | null; phase: string; score: number | null; maxScore: number; reviewedAt: Date | null };
export function pairedOutcomes(rows: OutcomeRow[]) {
  const pairs = new Map<string, { pre: number[]; post: number[] }>();
  let validReviews = 0;
  for (const row of rows) {
    if (!row.eventId || !row.reviewedAt || row.score === null || row.maxScore <= 0 || row.score < 0 || row.score > row.maxScore || !['PRE','POST','PRE_VISIT', 'POST_VISIT'].includes(row.phase)) continue;
    validReviews++;
    const key = JSON.stringify([row.participantId, row.eventId]);
    const pair = pairs.get(key) || { pre: [], post: [] };
    pair[['PRE','PRE_VISIT'].includes(row.phase) ? 'pre' : 'post'].push(row.score / row.maxScore * 100);
    pairs.set(key, pair);
  }
  const matched = [...pairs.values()].filter(p => p.pre.length && p.post.length);
  const pre = matched.map(p => average(p.pre)!), post = matched.map(p => average(p.post)!);
  return { pairs: matched.length, validReviews, unmatchedParticipantEvents: pairs.size - matched.length, prePercent: average(pre), postPercent: average(post), changePoints: average(post.map((value, i) => value - pre[i])), method: 'Pair the same participant and event; average normalized reviewed scores within each phase, then weight each pair equally. Descriptive association, not causal impact; assignments may differ in difficulty.' };
}

export type DemandBucket = { month: string; requests: number | null };
export function demandForecast(buckets: DemandBucket[], now = new Date()) {
  const current = monthIndex(monthOf(now));
  const byMonth = new Map(buckets.map(b => [b.month, b.requests]));
  const history = Array.from({ length: 12 }, (_, i) => {
    const month = indexMonth(current - 12 + i), value = byMonth.get(month);
    return { month, requests: typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null };
  });
  const latest = history.slice(-3), ready = latest.every(b => b.requests !== null);
  const errors: number[] = [];
  // Two-month horizon: the immediately preceding month was still open at prediction time.
  for (let i = 4; i < history.length; i++) {
    const training = history.slice(i - 4, i - 1);
    if (history[i].requests !== null && training.every(b => b.requests !== null)) errors.push(Math.abs(average(training.map(b => b.requests!))! - history[i].requests!));
  }
  return { targetMonth: indexMonth(current + 1), estimate: ready ? average(latest.map(b => b.requests!)) : null, status: ready ? 'BASELINE_READY' : 'INSUFFICIENT_HISTORY', knownMonths: history.filter(b => b.requests !== null).length, requiredMonths: 3, history, meanAbsoluteError: average(errors), backtestWindows: errors.length, method: 'Arithmetic mean of the latest three completed calendar months of recorded visit requests. Forecast targets next calendar month; current partial month is excluded. Rolling backtest uses the same two-month horizon and no future data. MAE is requests per month, not a confidence interval.' };
}

export type SchoolEvidence = { school: string; participants: number; present: number; attendanceRecords: number; completedEvents: number; requestedEvents: number; outcome: ReturnType<typeof pairedOutcomes> };
export function prioritizeSchool(row: SchoolEvidence) {
  const attendanceGap = row.attendanceRecords ? 1 - Math.min(1, row.present / row.attendanceRecords) : null;
  const learningGap = row.outcome.pairs >= 3 && row.outcome.postPercent !== null ? Math.max(0, 1 - row.outcome.postPercent / 100) : null;
  const unmetDemand = row.requestedEvents / Math.max(1, row.requestedEvents + row.completedEvents);
  const score = Math.round((40 * (attendanceGap ?? 0) + 40 * (learningGap ?? 0) + 20 * unmetDemand) * 100) / 100;
  const evidenceCoverage = (Number(attendanceGap !== null) + Number(learningGap !== null) + Number(row.requestedEvents + row.completedEvents > 0)) / 3;
  const actions: string[] = [];
  if (!row.completedEvents && !row.present) actions.push('No completed visit or present attendance is recorded in this period; review a service-coverage opportunity with the school. This does not prove the school has never been served.');
  if (attendanceGap === null) actions.push('Record attendance before interpreting access gaps.');
  else if (attendanceGap > .25) actions.push('Discuss attendance barriers and plan a smaller follow-up session.');
  if (learningGap === null) actions.push('Collect at least three paired, reviewed PRE_VISIT / POST_VISIT outcomes.');
  else if (learningGap > .4) actions.push('Review challenging concepts and plan a supervised reinforcement activity.');
  if (row.requestedEvents > 0) actions.push('Review outstanding visit requests with the school before scheduling.');
  if (!actions.length) actions.push('Continue monitoring with representative attendance and paired outcomes.');
  return { ...row, score, evidenceCoverage: Math.round(evidenceCoverage * 100), priority: score >= 50 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'REVIEW', attendanceGap, learningGap, unmetDemand, actions };
}
export const normalizeSchool = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
export function teacherMatch(teacher: { schoolName: string; subject: string | null }, event: { schoolName: string; subjects: string[] }) {
  const sameSchool = normalizeSchool(teacher.schoolName) === normalizeSchool(event.schoolName);
  const subjectMatch = Boolean(teacher.subject && event.subjects.some(subject => normalizeSchool(subject) === normalizeSchool(teacher.subject!)));
  return { sameSchool, subjectMatch, score: (sameSchool ? 40 : 0) + (subjectMatch ? 60 : 0) };
}
