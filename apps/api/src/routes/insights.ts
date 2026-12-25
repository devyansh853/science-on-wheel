import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.js';
import { buildInsights, educationEvidence } from '../services/insights.js';
import { insightPeriod } from '../services/insightsHelpers.js';
import { buildPeriodReport, mapSnapshot, metadataSelect, reportCsv, type ReportData } from '../services/reporting.js';
import { csvCell, monthOf, monthPeriod } from '../services/reportHelpers.js';
import { AppRole } from '../lib/masterRoles.js';

const router = Router();
const kinds = ['ON_DEMAND_DAILY', 'ON_DEMAND_ANNUAL'];
router.use(requireAuth, requireRole(AppRole.ADMIN));
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

router.get('/', async (req, res) => {
  const month = req.query.month ?? monthOf(new Date());
  try {
    if (typeof month !== 'string') throw new Error('Month must be YYYY-MM.');
    monthPeriod(month);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
  res.json(await buildInsights(month as string));
});

router.get('/reports', async (_req, res) => {
  const rows = await prisma.reportSnapshot.findMany({ where: { kind: { in: kinds } }, orderBy: { createdAt: 'desc' }, take: 100, select: metadataSelect });
  res.json({ reports: rows.map(mapSnapshot) });
});

router.post('/reports', async (req: AuthRequest, res) => {
  const now = new Date();
  let period;
  try {
    if (!['DAILY', 'ANNUAL'].includes(req.body?.period)) throw new Error('Choose DAILY or ANNUAL; monthly snapshots remain in Reports.');
    period = insightPeriod(req.body, now);
  } catch (error) {
    return res.status(400).json({ message: (error as Error).message });
  }
  const [base, education] = await Promise.all([buildPeriodReport(period.month, period, now), educationEvidence(period, now)]);
  const data = { ...base, education };
  const report = await prisma.reportSnapshot.create({
    data: {
      month: period.month,
      kind: `ON_DEMAND_${req.body.period}`,
      periodStart: period.start,
      periodEnd: period.end,
      createdAt: now,
      generatedById: req.auth!.userId,
      data: data as unknown as Prisma.InputJsonValue,
    },
    select: { ...metadataSelect, data: true },
  });
  res.status(201).json(mapSnapshot(report));
});

router.get('/reports/:id', async (req, res) => {
  const report = await prisma.reportSnapshot.findFirst({ where: { id: String(req.params.id), kind: { in: kinds } }, select: { ...metadataSelect, data: true } });
  if (!report) return res.status(404).json({ message: 'Period snapshot not found.' });
  res.json(mapSnapshot(report));
});

router.get('/reports/:id/download', async (req, res) => {
  const format = req.query.format ?? 'json';
  if (format !== 'json' && format !== 'csv') return res.status(400).json({ message: 'Format must be csv or json.' });
  const report = await prisma.reportSnapshot.findFirst({ where: { id: String(req.params.id), kind: { in: kinds } }, select: { ...metadataSelect, data: true } });
  if (!report) return res.status(404).json({ message: 'Period snapshot not found.' });
  res.setHeader('Content-Disposition', `attachment; filename="science-evidence-${report.month.replace(/[^0-9-]/g, '')}.${format}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (format === 'json') return res.type('application/json').send(JSON.stringify(mapSnapshot(report), null, 2));
  const data = report.data as unknown as ReportData & { education?: Awaited<ReturnType<typeof educationEvidence>> };
  const rows: unknown[][] = [];
  if (data.education) {
    for (const [key, value] of Object.entries(data.education.metrics)) rows.push(['education', key, value]);
    for (const [key, value] of Object.entries(data.education.outcome)) rows.push(['paired-outcome', key, value]);
    for (const school of data.education.schools) rows.push(['priority', school.school, school.score, `coverage=${school.evidenceCoverage}%; present=${school.present}`]);
  }
  res.type('text/csv; charset=utf-8').send(reportCsv(data) + '\r\n' + rows.map(row => row.map(csvCell).join(',')).join('\r\n'));
});

export default router;
