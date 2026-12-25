export const TIMEZONE = 'Asia/Kolkata' as const;
const OFFSET = 330 * 60_000;
export function monthOf(date: Date): string { return new Date(date.getTime() + OFFSET).toISOString().slice(0, 7); }
export function monthIndex(month: string): number {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || Number(month.slice(0, 4)) < 1900) throw new Error('Invalid month. Use YYYY-MM (year 1900 or later).');
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1;
}
export function indexMonth(index: number): string { return `${Math.floor(index / 12).toString().padStart(4, '0')}-${(index % 12 + 1).toString().padStart(2, '0')}`; }
export function monthPeriod(month: string, now = new Date()) {
  const index = monthIndex(month);
  const current = monthIndex(monthOf(now));
  if (index > current) throw new Error('Future months cannot be reported.');
  const start = new Date(Date.UTC(Math.floor(index / 12), index % 12, 1) - OFFSET);
  const closedEnd = new Date(Date.UTC(Math.floor((index + 1) / 12), (index + 1) % 12, 1) - OFFSET);
  return { month, start, end: index === current ? now : closedEnd, isPartial: index === current };
}
export function missingMonths(first: Date | null, now: Date, existing: string[], limit = 24) {
  if (!first) return { months: [] as string[], pendingMonths: 0 };
  const start = monthIndex(monthOf(first)), end = monthIndex(monthOf(now));
  const done = [...new Set(existing.map(monthIndex))].filter(i => i >= start && i < end).sort((a, b) => a - b);
  const pendingMonths = Math.max(0, end - start - done.length);
  const months: string[] = [];
  let cursor = start;
  // Walk gaps between stored months, never every month across an unbounded date range.
  for (const stop of [...done, end]) {
    while (cursor < stop && months.length < limit) months.push(indexMonth(cursor++));
    if (months.length >= limit) break;
    cursor = stop + 1;
  }
  return { months, pendingMonths };
}
export const inPeriod = (value: Date, start: Date, end: Date) => value >= start && value < end;
export const average = (values: number[]): number | null => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 100) / 100 : null;
export function schoolIdentity(user: { schoolId?: string | null; udiseCode: string | null; schoolName: string | null; district: string | null }) {
  if (user.schoolId) return `school-id:${user.schoolId}`;
  const normalize = (value: string | null) => (value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  const code = normalize(user.udiseCode);
  return code ? `udise:${code}` : `school:${JSON.stringify([normalize(user.schoolName), normalize(user.district)])}`;
}
export function csvCell(value: unknown): string {
  let text = value == null ? '' : String(value);
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
