import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AuthRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { AppRole } from '../lib/masterRoles.js';
import {
  masterCount,
  masterDelete,
  masterInsert,
  masterSelect,
  masterUpdate,
} from '../lib/supabaseMaster.js';

const router = Router();
const admin = requireRole(AppRole.ADMIN);

// Generates a text primary key compatible with the Master DB's text id columns.
const newId = () => `sow_${randomUUID().replace(/-/g, '')}`;
const strParam = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const clampLimit = (v: unknown, fallback = 100) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), 500) : fallback;
};

// --- Public reference routes (non-PII geography only) ---

router.get('/health', async (_req, res) => {
  try {
    const [states, regions, districts, roles, permissions, rolePermissions, schools, users, events, experiments, games, students, teachers, datewiseReports, reportSnapshots] =
      await Promise.all([
        masterCount('State'),
        masterCount('Region'),
        masterCount('District'),
        masterCount('Role'),
        masterCount('Permission'),
        masterCount('RolePermission'),
        masterCount('School'),
        masterCount('User'),
        masterCount('Event'),
        masterCount('Experiment'),
        masterCount('Game'),
        masterCount('Student'),
        masterCount('Teacher'),
        masterCount('DatewiseReport'),
        masterCount('ReportSnapshot'),
      ]);
    res.json({
      ok: true,
      project: 'Science On Wheels - Master',
      ref: 'kctmcpcjsdsnvkzwowlq',
      counts: {
        State: states,
        Region: regions,
        District: districts,
        Role: roles,
        Permission: permissions,
        RolePermission: rolePermissions,
        School: schools,
        User: users,
        Student: students,
        Teacher: teachers,
        Event: events,
        Experiment: experiments,
        Game: games,
        DatewiseReport: datewiseReports,
        ReportSnapshot: reportSnapshots,
      },
    });
  } catch (err: any) {
    res.status(err?.status || 502).json({ ok: false, message: err?.message || 'Unable to reach Master DB.' });
  }
});

router.get('/reference/locations', async (req, res) => {
  const districtId = strParam(req.query.districtId);
  const [states, regions, districts, blocks] = await Promise.all([
    masterSelect('State', { select: 'id,name,code', order: 'name.asc' }),
    masterSelect('Region', { select: 'id,stateId,name', order: 'name.asc' }),
    masterSelect('District', { select: 'id,regionId,name', order: 'name.asc' }),
    districtId
      ? masterSelect('Block', { select: 'id,districtId,name', filters: { districtId }, order: 'name.asc' })
      : Promise.resolve([]),
  ]);
  res.json({ states, regions, districts, blocks });
});

// --- Authenticated routes matching the 66-table Master schema ---

router.use(requireAuth);
router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// RBAC inspection (Admin only)
router.get('/rbac', admin, async (_req, res) => {
  const [roles, permissions, rolePermissions] = await Promise.all([
    masterSelect<{ id: string; name: string; description: string }>('Role', { order: 'name.asc' }),
    masterSelect<{ id: string; key: string; description: string }>('Permission', { order: 'key.asc' }),
    masterSelect<{ roleId: string; permissionId: string }>('RolePermission'),
  ]);
  const permMap = new Map(permissions.map(p => [p.id, p.key]));
  const roleMatrix = roles.map(r => ({
    ...r,
    permissions: rolePermissions
      .filter(rp => rp.roleId === r.id)
      .map(rp => permMap.get(rp.permissionId))
      .filter(Boolean)
      .sort(),
  }));
  res.json({ roles: roleMatrix, permissions });
});

// Schools (Master School table — 29 columns)
const schoolCreateSchema = z.object({
  name: z.string().trim().min(2).max(200),
  udiseCode: z.string().trim().regex(/^\d{11}$/).optional(),
  schoolType: z.string().trim().max(80).optional(),
  board: z.string().trim().max(80).optional(),
  medium: z.string().trim().max(80).optional(),
  establishedYear: z.string().trim().max(10).optional(),
  address: z.string().trim().max(500).optional(),
  cityVillage: z.string().trim().max(120).optional(),
  pinCode: z.string().trim().regex(/^\d{6}$/).optional(),
  regionId: z.string().trim().optional(),
  districtId: z.string().trim().optional(),
  blockId: z.string().trim().optional(),
  latitude: z.number().finite().min(-90).max(90).optional(),
  longitude: z.number().finite().min(-180).max(180).optional(),
  principalName: z.string().trim().max(150).optional(),
  principalPhone: z.string().trim().max(30).optional(),
  principalEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().max(30).optional(),
  totalStudents: z.number().int().min(0).max(50000).optional(),
  hasScienceLab: z.boolean().default(false),
  hasElectricity: z.boolean().default(true),
  hasInternet: z.boolean().default(false),
  priorityScore: z.number().finite().default(0),
  priorityCategory: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
}).strict();

router.get('/schools', async (req, res) => {
  const districtId = strParam(req.query.districtId) || undefined;
  const regionId = strParam(req.query.regionId) || undefined;
  const q = strParam(req.query.q);
  const rows = await masterSelect('School', {
    select: '*,Region(id,name),District(id,name),Block(id,name)',
    filters: {
      districtId,
      regionId,
      name: q ? `ilike.*${q}*` : undefined,
    },
    order: 'name.asc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.post('/schools', admin, async (req, res) => {
  const parsed = schoolCreateSchema.parse(req.body);
  const now = new Date().toISOString();
  const identityKey = parsed.udiseCode
    ? `udise:${parsed.udiseCode}`
    : `name:${parsed.name.toLowerCase().replace(/\s+/g, '-')}`;
  const created = await masterInsert('School', {
    id: newId(),
    identityKey,
    locationVerified: false,
    ...parsed,
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json(created);
});

router.patch('/schools/:id', admin, async (req, res) => {
  const parsed = schoolCreateSchema.partial().parse(req.body);
  const updated = await masterUpdate('School', String(req.params.id), {
    ...parsed,
    updatedAt: new Date().toISOString(),
  });
  if (!updated) return res.status(404).json({ message: 'School not found in Master DB.' });
  res.json(updated);
});

// School visit registrations (Master SchoolRegistration table)
const schoolRegSchema = z.object({
  schoolId: z.string().trim().min(1),
  preferredDate: z.string().datetime(),
  alternativeDate: z.string().datetime().optional(),
  expectedStudentCount: z.number().int().min(1).max(10000),
  topicsRequested: z.array(z.string().trim().min(1).max(120)).default([]),
  notes: z.string().trim().max(2000).optional(),
}).strict();

router.get('/school-registrations', admin, async (req, res) => {
  const rows = await masterSelect('SchoolRegistration', {
    select: '*,School(id,name,udiseCode,districtId,regionId)',
    filters: { status: strParam(req.query.status) || undefined },
    order: 'createdAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.post('/school-registrations', async (req, res) => {
  const parsed = schoolRegSchema.parse(req.body);
  const created = await masterInsert('SchoolRegistration', {
    id: newId(),
    ...parsed,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  });
  res.status(201).json(created);
});

// Students & Teachers (replace legacy Participant table)
const studentCreateSchema = z.object({
  schoolId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(150),
  grade: z.string().trim().min(1).max(40),
  section: z.string().trim().max(20).optional(),
  rollNumber: z.string().trim().max(40).optional(),
}).strict();

router.get('/students', async (req, res) => {
  const rows = await masterSelect('Student', {
    select: '*,School(id,name)',
    filters: {
      schoolId: strParam(req.query.schoolId) || undefined,
      isActive: true,
    },
    order: 'name.asc',
    limit: clampLimit(req.query.limit, 200),
  });
  res.json(rows);
});

router.post('/students', async (req: AuthRequest, res) => {
  const parsed = studentCreateSchema.parse(req.body);
  const now = new Date().toISOString();
  const created = await masterInsert('Student', {
    id: newId(),
    ...parsed,
    totalXp: 0,
    level: 1,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json(created);
});

const teacherCreateSchema = z.object({
  schoolId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(150),
  subjectTaught: z.string().trim().max(120).optional(),
}).strict();

router.get('/teachers', async (req, res) => {
  const rows = await masterSelect('Teacher', {
    select: '*,School(id,name)',
    filters: {
      schoolId: strParam(req.query.schoolId) || undefined,
      isActive: true,
    },
    order: 'name.asc',
    limit: clampLimit(req.query.limit, 200),
  });
  res.json(rows);
});

router.post('/teachers', async (req, res) => {
  const parsed = teacherCreateSchema.parse(req.body);
  const now = new Date().toISOString();
  const created = await masterInsert('Teacher', {
    id: newId(),
    ...parsed,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
  res.status(201).json(created);
});

// Events & Experiments (Master schema column names)
router.get('/events', async (req, res) => {
  const rows = await masterSelect('Event', {
    select: '*,School(id,name,cityVillage,districtId),Bus(id,busCode,registrationNumber)',
    filters: {
      status: strParam(req.query.status) || undefined,
      schoolId: strParam(req.query.schoolId) || undefined,
    },
    order: 'eventDate.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/experiments', async (req, res) => {
  const rows = await masterSelect('Experiment', {
    filters: {
      subject: strParam(req.query.subject) || undefined,
      isActive: true,
    },
    order: 'title.asc',
    limit: clampLimit(req.query.limit, 200),
  });
  res.json(rows);
});

router.get('/quizzes', async (req, res) => {
  const rows = await masterSelect('Quiz', {
    select: '*,Experiment(id,title,subject)',
    order: 'createdAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/certificates', admin, async (req, res) => {
  const rows = await masterSelect('Certificate', {
    select: '*,Student(id,name,schoolId),Event(id,title,eventDate)',
    order: 'issuedAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

// Fleet, Routing & Field Operations (Admin only)
router.get('/buses', admin, async (req, res) => {
  const rows = await masterSelect('Bus', {
    select: '*,Region(id,name),BusMaintenanceRecord(id,serviceType,serviceDate,nextDueDate)',
    filters: { regionId: strParam(req.query.regionId) || undefined },
    order: 'registrationNumber.asc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/routes', admin, async (req, res) => {
  const rows = await masterSelect('Route', {
    select: '*,Region(id,name),RouteStop(id,stopOrder,stopName,status,schoolId)',
    filters: { status: strParam(req.query.status) || undefined },
    order: 'createdAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/trips', admin, async (req, res) => {
  const rows = await masterSelect('Trip', {
    select: '*,Route(id,routeCode,routeName),Bus(id,busCode,registrationNumber)',
    filters: { status: strParam(req.query.status) || undefined },
    order: 'scheduledDate.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

// Inventory, Procurement, Issues, Expenses & Vault (Admin only)
router.get('/inventory', admin, async (_req, res) => {
  const [equipmentMasters, equipment, consumables] = await Promise.all([
    masterSelect('EquipmentMaster', { order: 'name.asc', limit: 200 }),
    masterSelect('Equipment', { select: '*,EquipmentMaster(id,name,category),Bus(id,busCode)', limit: 200 }),
    masterSelect('Consumable', { order: 'name.asc', limit: 200 }),
  ]);
  res.json({ equipmentMasters, equipment, consumables });
});

router.get('/procurement', admin, async (req, res) => {
  const rows = await masterSelect('ProcurementRequest', {
    filters: { status: strParam(req.query.status) || undefined },
    order: 'createdAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/issues', admin, async (req, res) => {
  const rows = await masterSelect('OperationalIssue', {
    filters: { status: strParam(req.query.status) || undefined },
    order: 'createdAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/expenses', admin, async (_req, res) => {
  const rows = await masterSelect('OperationalExpense', {
    order: 'expenseDate.desc',
    limit: 200,
  });
  res.json(rows);
});

router.get('/documents', admin, async (_req, res) => {
  const rows = await masterSelect('DocumentVault', {
    order: 'createdAt.desc',
    limit: 200,
  });
  res.json(rows);
});

// Analytics & Governance (Admin only)
router.get('/coverage', admin, async (_req, res) => {
  const rows = await masterSelect('GeographicCoverageRecord', {
    select: '*,District(id,name,regionId)',
    order: 'coveragePercentage.desc',
    limit: 100,
  });
  res.json(rows);
});

router.get('/prioritization', admin, async (_req, res) => {
  const rows = await masterSelect('AIPrioritizationModel', {
    select: '*,School(id,name,districtId,priorityCategory)',
    order: 'finalCalculatedRank.asc',
    limit: 100,
  });
  res.json(rows);
});

router.get('/audit-logs', admin, async (req, res) => {
  const rows = await masterSelect('AuditLog', {
    order: 'createdAt.desc',
    limit: clampLimit(req.query.limit, 100),
  });
  res.json(rows);
});

router.get('/system-config', admin, async (_req, res) => {
  const rows = await masterSelect('SystemConfig', { order: 'key.asc', limit: 200 });
  res.json(rows);
});

router.delete('/schools/:id', admin, async (req, res) => {
  const deleted = await masterDelete('School', String(req.params.id));
  if (!deleted) return res.status(404).json({ message: 'School not found in Master DB.' });
  res.json({ ok: true });
});

router.use((error: any, _req: any, res: any, next: any) => {
  if (error instanceof z.ZodError) {
    return res.status(400).json({ message: error.issues.map(i => i.message).join(' '), issues: error.issues });
  }
  if (error?.status) {
    return res.status(error.status).json({ message: error.message });
  }
  next(error);
});

export default router;

