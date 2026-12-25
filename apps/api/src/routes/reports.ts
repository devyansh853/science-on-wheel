import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.js';
import { catchUpReports, createReport, mapSnapshot, metadataSelect, monthOf, monthPeriod, pendingReportMonths, reportCsv, type ReportData } from '../services/reporting.js';
import { datewiseReportCsv, generateAndStoreDatewiseReport } from '../services/datewiseReports.js';
import { AppRole } from '../lib/masterRoles.js';

const router = Router();
router.use(requireAuth, requireRole(AppRole.ADMIN));
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

// --- Datewise Reports (stored in Master DB public."DatewiseReport") ---

const datewiseGenSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.').optional(),
  kind: z.enum(['DAILY', 'SCHOOL_DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM_RANGE', 'ANNUAL']).optional(),
  schoolId: z.string().optional().nullable(),
  districtId: z.string().optional().nullable(),
  regionId: z.string().optional().nullable(),
}).strict();

router.get('/datewise', async (req, res) => {
  const from = typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : undefined;
  const to = typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : undefined;
  const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : undefined;
  const kind = typeof req.query.kind === 'string' && req.query.kind ? req.query.kind : undefined;
  const schoolId = typeof req.query.schoolId === 'string' && req.query.schoolId ? req.query.schoolId : undefined;
  const districtId = typeof req.query.districtId === 'string' && req.query.districtId ? req.query.districtId : undefined;

  const where: any = {};
  if (date) where.reportDate = new Date(`${date}T00:00:00.000Z`);
  else if (from || to) {
    where.reportDate = {
      ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to ? { lte: new Date(`${to}T00:00:00.000Z`) } : {}),
    };
  }
  if (kind) where.kind = kind;
  if (schoolId) where.schoolId = schoolId;
  if (districtId) where.districtId = districtId;

  const reports = await prisma.datewiseReport.findMany({
    where,
    orderBy: [{ reportDate: 'desc' }, { updatedAt: 'desc' }],
    take: 365,
    select: {
      id: true,
      reportDate: true,
      kind: true,
      reportKey: true,
      periodStart: true,
      periodEnd: true,
      schoolId: true,
      districtId: true,
      regionId: true,
      totalEvents: true,
      completedEvents: true,
      totalSessions: true,
      studentsPresent: true,
      teachersPresent: true,
      gamesPlayed: true,
      quizAttempts: true,
      feedbackCount: true,
      certificatesIssued: true,
      avgQuizPercent: true,
      avgGameScore: true,
      avgFeedbackRating: true,
      summary: true,
      createdAt: true,
      updatedAt: true,
      School: { select: { id: true, name: true } },
      District: { select: { id: true, name: true } },
      Region: { select: { id: true, name: true } },
    },
  });

  res.json({
    count: reports.length,
    reports: reports.map(r => ({ ...r, reportDate: r.reportDate.toISOString().slice(0, 10) })),
  });
});

router.post('/datewise/generate', async (req: AuthRequest, res) => {
  const parsed = datewiseGenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid datewise report request.', issues: parsed.error.issues });
  try {
    const saved = await generateAndStoreDatewiseReport({ ...parsed.data, generatedById: req.auth!.userId });
    res.status(201).json({ ...saved, reportDate: saved.reportDate.toISOString().slice(0, 10) });
  } catch (err: any) {
    res.status(400).json({ message: err?.message || 'Unable to generate datewise report.' });
  }
});

router.post('/datewise/backfill', async (req: AuthRequest, res) => {
  const parsed = z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Provide from and to as YYYY-MM-DD.' });
  const start = new Date(`${parsed.data.from}T00:00:00.000Z`);
  const end = new Date(`${parsed.data.to}T00:00:00.000Z`);
  if (end < start) return res.status(400).json({ message: 'End date must be on or after start date.' });
  const dayCount = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  if (dayCount > 90) return res.status(400).json({ message: 'Backfill range is limited to 90 days per request.' });

  const results = [];
  for (let i = 0; i < dayCount; i++) {
    const d = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
    const saved = await generateAndStoreDatewiseReport({ date: d, kind: 'DAILY', generatedById: req.auth!.userId });
    results.push({ id: saved.id, reportDate: d, totalEvents: saved.totalEvents, gamesPlayed: saved.gamesPlayed, quizAttempts: saved.quizAttempts, feedbackCount: saved.feedbackCount });
  }
  res.status(201).json({ count: results.length, reports: results });
});

router.get('/datewise/:id/download', async (req, res) => {
  const format = req.query.format ?? 'json';
  if (format !== 'csv' && format !== 'json') return res.status(400).json({ message: 'Format must be csv or json.' });
  const report = await prisma.datewiseReport.findUnique({ where: { id: String(req.params.id) } });
  if (!report) return res.status(404).json({ message: 'Datewise report not found.' });
  const safeDate = report.reportDate.toISOString().slice(0, 10);
  res.setHeader('Content-Disposition', `attachment; filename="sow-daily-report-${safeDate}.${format}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (format === 'json') return res.type('application/json').send(JSON.stringify({ ...report, reportDate: safeDate }, null, 2));
  res.type('text/csv; charset=utf-8').send(datewiseReportCsv(report));
});

router.get('/datewise/:id', async (req, res) => {
  const report = await prisma.datewiseReport.findUnique({
    where: { id: String(req.params.id) },
    include: { School: { select: { id: true, name: true } }, District: { select: { id: true, name: true } }, Region: { select: { id: true, name: true } } },
  });
  if (!report) return res.status(404).json({ message: 'Datewise report not found.' });
  res.json({ ...report, reportDate: report.reportDate.toISOString().slice(0, 10) });
});

router.delete('/datewise/:id', async (req, res) => {
  await prisma.datewiseReport.delete({ where: { id: String(req.params.id) } });
  res.status(204).send();
});

// --- Monthly / Snapshot Reports (Master DB public."ReportSnapshot") ---

router.get('/', async (_req, res) => {
  const [reports, pending] = await Promise.all([
    prisma.reportSnapshot.findMany({ where: { kind: { in: ['MONTHLY', 'ON_DEMAND'] } }, orderBy: { createdAt: 'desc' }, select: metadataSelect }),
    pendingReportMonths(),
  ]);
  res.json({ reports: reports.map(mapSnapshot), pendingMonths: pending.pendingMonths });
});

router.post('/generate', async (req: AuthRequest, res) => {
  const now = new Date();
  const month: unknown = req.body?.month ?? monthOf(now);
  try {
    if (typeof month !== 'string') throw new Error('Month must be YYYY-MM.');
    monthPeriod(month, now);
  } catch (error) {
    return res.status(400).json({ message: error instanceof Error ? error.message : 'Invalid month.' });
  }
  res.status(201).json(await createReport(month as string, req.auth!.userId, 'ON_DEMAND', now));
});

router.post('/catch-up', async (req: AuthRequest, res) => {
  res.json(await catchUpReports(req.auth!.userId));
});

router.get('/:id/download', async (req, res) => {
  const format = req.query.format ?? 'json';
  if (format !== 'csv' && format !== 'json') return res.status(400).json({ message: 'Format must be csv or json.' });
  const report = await prisma.reportSnapshot.findUnique({ where: { id: String(req.params.id) }, select: { ...metadataSelect, data: true } });
  if (!report) return res.status(404).json({ message: 'Report not found.' });
  const safeMonth = /^\d{4}-\d{2}$/.test(report.month) ? report.month : 'snapshot';
  res.setHeader('Content-Disposition', `attachment; filename="science-on-wheels-${safeMonth}.${format}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (format === 'json') return res.type('application/json').send(JSON.stringify(mapSnapshot(report), null, 2));
  res.type('text/csv; charset=utf-8').send(reportCsv(report.data as unknown as ReportData));
});

router.get('/:id', async (req, res) => {
  const report = await prisma.reportSnapshot.findUnique({ where: { id: String(req.params.id) }, select: { ...metadataSelect, data: true } });
  if (!report) return res.status(404).json({ message: 'Report not found.' });
  res.json(mapSnapshot(report));
});

export default router;
