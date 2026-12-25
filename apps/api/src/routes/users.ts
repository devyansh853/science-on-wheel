import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AccountType, RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth, requireRole, requireSchoolAccount } from '../middleware/auth.js';
import { emitDataChanged } from '../services/socket.js';
import { findOrCreateSchool } from '../services/schoolIdentity.js';
import { AppRole, formatAppEvent, formatAppUser, getRoleId, masterUserInclude } from '../lib/masterRoles.js';

const router = Router();
router.use((_req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

const userSchema = z.object({
  username: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6).optional().or(z.literal('')),
  name: z.string().min(2),
  schoolName: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  udiseCode: z.string().optional().nullable(),
  schoolType: z.string().optional().nullable(),
  board: z.string().optional().nullable(),
  medium: z.string().optional().nullable(),
  cityVillage: z.string().optional().nullable(),
  pinCode: z.string().optional().nullable(),
  establishedYear: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  principalName: z.string().optional().nullable(),
  principalPhone: z.string().optional().nullable(),
  principalEmail: z.string().optional().nullable(),
  role: z.enum(['USER', 'ADMIN']).default('USER'),
  roleName: z.enum(['SUPER_ADMIN', 'REGIONAL_ADMIN', 'SCIENCE_COMMUNICATOR', 'TEACHER', 'STUDENT']).optional(),
  accountType: z.enum(['SCHOOL', 'STUDENT']).default('SCHOOL'),
  isActive: z.boolean().optional(),
});

const fullInclude = {
  ...masterUserInclude,
  EventRegistration: {
    orderBy: { createdAt: 'desc' as const },
    include: {
      Event: {
        include: {
          School: { include: { District: true, Region: { include: { State: true } } } },
        },
      },
    },
  },
  _count: {
    select: {
      EventRegistration: true,
      Feedback: true,
      QuizAttempt: true,
      GameScore: true,
      GameAttempt: true,
      ActivityEvent: true,
      Student_Student_ownerIdToUser: true,
      Teacher_Teacher_ownerIdToUser: true,
      LearningResource: true,
      LearningAssignment: true,
      CompletionRequest: true,
      MessageDelivery: true,
    },
  },
};

function serializeUser(u: any) {
  const base = formatAppUser(u);
  const registrations = (u.EventRegistration || []).map((r: any) => ({
    ...r,
    event: r.Event ? formatAppEvent(r.Event) : undefined,
  }));
  const count = u._count
    ? {
        registrations: u._count.EventRegistration ?? 0,
        feedback: u._count.Feedback ?? 0,
        quizAttempts: u._count.QuizAttempt ?? 0,
        gameScores: u._count.GameScore ?? 0,
        gameAttempts: u._count.GameAttempt ?? 0,
        activityEvents: u._count.ActivityEvent ?? 0,
        participants: (u._count.Student_Student_ownerIdToUser ?? 0) + (u._count.Teacher_Teacher_ownerIdToUser ?? 0),
        resources: u._count.LearningResource ?? 0,
        assignments: u._count.LearningAssignment ?? 0,
        completionRequests: u._count.CompletionRequest ?? 0,
        deliveries: u._count.MessageDelivery ?? 0,
      }
    : undefined;
  return { ...base, registrations, _count: count };
}

async function dependentCount(userId: string) {
  const [regs, feedback, quizzes, games, attempts, acts, presence, students, teachers, resources, assignments, deliveries] =
    await Promise.all([
      prisma.eventRegistration.count({ where: { userId } }),
      prisma.feedback.count({ where: { userId } }),
      prisma.quizAttempt.count({ where: { userId } }),
      prisma.gameScore.count({ where: { userId } }),
      prisma.gameAttempt.count({ where: { userId } }),
      prisma.activityEvent.count({ where: { userId } }),
      prisma.userPresence.count({ where: { userId } }),
      prisma.student.count({ where: { OR: [{ ownerId: userId }, { userId }] } }),
      prisma.teacher.count({ where: { OR: [{ ownerId: userId }, { userId }] } }),
      prisma.learningResource.count({ where: { authorId: userId } }),
      prisma.learningAssignment.count({ where: { createdById: userId } }),
      prisma.messageDelivery.count({ where: { userId } }),
    ]);
  return regs + feedback + quizzes + games + attempts + acts + presence + students + teachers + resources + assignments + deliveries;
}

router.get('/', requireAuth, requireRole(AppRole.ADMIN), async (req: AuthRequest, res) => {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' }, include: fullInclude });
  const serialized = users.map(serializeUser);
  const activeAdminCount = serialized.filter(u => u.role === 'ADMIN' && u.isActive).length;
  const withPolicy = serialized.map(user => {
    const dependencies = Object.values(user._count || {}).reduce((a, b) => a + (Number(b) || 0), 0);
    const reason = user.id === req.auth!.userId
      ? 'You cannot delete your own account.'
      : user.role === 'ADMIN' && user.isActive && activeAdminCount <= 1
        ? 'The last active administrator cannot be deleted.'
        : dependencies > 0
          ? 'This account has dependent records or history. Deactivate or archive it instead.'
          : null;
    return { ...user, deletion: { allowed: !reason, reason } };
  });
  res.json(withPolicy);
});

router.post('/', requireAuth, requireRole(AppRole.ADMIN), async (req, res) => {
  const parsed = userSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.password) {
    return res.status(400).json({ message: 'Valid user information and password are required.' });
  }
  try {
    const d = parsed.data;
    const roleName: RoleName = d.roleName
      ? (d.roleName as RoleName)
      : d.role === 'ADMIN'
        ? RoleName.SUPER_ADMIN
        : d.accountType === 'STUDENT'
          ? RoleName.STUDENT
          : RoleName.TEACHER;
    const roleId = await getRoleId(roleName);
    const school = d.schoolName?.trim()
      ? await findOrCreateSchool({
          name: d.schoolName,
          udiseCode: d.udiseCode,
          schoolType: d.schoolType,
          board: d.board,
          medium: d.medium,
          establishedYear: d.establishedYear,
          address: d.address,
          cityVillage: d.cityVillage,
          district: d.district,
          state: d.state,
          pinCode: d.pinCode,
          principalName: d.principalName,
          principalPhone: d.principalPhone,
          principalEmail: d.principalEmail,
          contactPhone: d.phone,
        })
      : null;

    const user = await prisma.user.create({
      data: {
        username: d.username,
        email: d.email,
        name: d.name,
        phone: d.phone || null,
        passwordHash: await bcrypt.hash(d.password!, 12),
        roleId,
        accountType: d.accountType as AccountType,
        status: d.isActive === false ? 'INACTIVE' : 'ACTIVE',
        schoolId: school?.id || null,
        districtId: school?.districtId || null,
        regionId: school?.regionId || null,
      },
      include: fullInclude,
    });
    const out = serializeUser(user);
    emitDataChanged('users', out);
    res.status(201).json(out);
  } catch (e: any) {
    res.status(409).json({ message: e?.message || 'Username or email is already in use.' });
  }
});

router.put('/:id', requireAuth, requireSchoolAccount, async (req: AuthRequest, res) => {
  const paramId = req.params.id as string;
  const isAdmin = req.auth!.role === 'ADMIN';
  if (!isAdmin && paramId !== req.auth!.userId) {
    return res.status(403).json({ message: 'You can only update your own profile.' });
  }

  const parsed = userSchema.partial().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid input data.', issues: parsed.error.issues });
  const d = parsed.data;

  const existing = await prisma.user.findUnique({ where: { id: paramId }, include: masterUserInclude });
  if (!existing) return res.status(404).json({ message: 'User not found.' });

  const updateData: Record<string, any> = {};
  if (d.name !== undefined) updateData.name = d.name;
  if (d.email !== undefined) updateData.email = d.email;
  if (d.username !== undefined) updateData.username = d.username;
  if (d.phone !== undefined) updateData.phone = d.phone;

  if (d.password && d.password.length > 0) {
    if (!isAdmin) {
      const currentPassword = req.body.currentPassword;
      if (!currentPassword) return res.status(400).json({ message: 'Current password is required to update your password.' });
      if (!(await bcrypt.compare(currentPassword, existing.passwordHash))) {
        return res.status(400).json({ message: 'Current password does not match.' });
      }
    }
    updateData.passwordHash = await bcrypt.hash(d.password, 12);
  }

  if (isAdmin) {
    if (d.isActive !== undefined) updateData.status = d.isActive ? 'ACTIVE' : 'INACTIVE';
    if (d.accountType !== undefined) updateData.accountType = d.accountType;
    if (d.roleName) updateData.roleId = await getRoleId(d.roleName as RoleName);
    else if (d.role) updateData.roleId = await getRoleId(d.role === 'ADMIN' ? RoleName.SUPER_ADMIN : RoleName.TEACHER);
  }

  const schoolTouched =
    d.schoolName || d.udiseCode || d.schoolType || d.board || d.medium || d.cityVillage ||
    d.district || d.state || d.pinCode || d.address || d.principalName !== undefined ||
    d.principalPhone !== undefined || d.principalEmail !== undefined;

  if (schoolTouched) {
    const targetName = d.schoolName?.trim() || existing.School?.name;
    if (targetName) {
      const school = await findOrCreateSchool({
        name: targetName,
        udiseCode: d.udiseCode ?? existing.School?.udiseCode,
        schoolType: d.schoolType ?? existing.School?.schoolType,
        board: d.board ?? existing.School?.board,
        medium: d.medium ?? existing.School?.medium,
        establishedYear: d.establishedYear ?? existing.School?.establishedYear,
        address: d.address ?? existing.School?.address,
        cityVillage: d.cityVillage ?? existing.School?.cityVillage,
        district: d.district ?? existing.School?.District?.name,
        state: d.state ?? undefined,
        pinCode: d.pinCode ?? existing.School?.pinCode,
        principalName: d.principalName ?? existing.School?.principalName,
        principalPhone: d.principalPhone ?? existing.School?.principalPhone,
        principalEmail: d.principalEmail ?? existing.School?.principalEmail,
        contactPhone: d.phone ?? existing.phone,
      });
      updateData.schoolId = school.id;
      updateData.districtId = school.districtId;
      updateData.regionId = school.regionId;
    }
  }

  try {
    const user = await prisma.user.update({ where: { id: paramId }, data: updateData, include: fullInclude });
    const out = serializeUser(user);
    emitDataChanged('users', out);
    res.json(out);
  } catch (e: any) {
    res.status(400).json({ message: e?.message || 'Failed to update user profile.' });
  }
});

router.delete('/:id', requireAuth, requireRole(AppRole.ADMIN), async (req: AuthRequest, res) => {
  const id = req.params.id as string;
  if (id === req.auth!.userId) return res.status(409).json({ message: 'You cannot delete your own account.' });
  const target = await prisma.user.findUnique({ where: { id }, include: { Role: true } });
  if (!target) return res.status(404).json({ message: 'User account not found.' });
  if (['SUPER_ADMIN', 'REGIONAL_ADMIN'].includes(target.Role.name) && target.status === 'ACTIVE') {
    const activeAdmins = await prisma.user.count({
      where: { status: 'ACTIVE', Role: { name: { in: ['SUPER_ADMIN', 'REGIONAL_ADMIN'] } } },
    });
    if (activeAdmins <= 1) return res.status(409).json({ message: 'The last active administrator cannot be deleted.' });
  }
  if ((await dependentCount(id)) > 0) {
    return res.status(409).json({ message: 'This account has dependent records or history. Deactivate or archive it instead.' });
  }
  await prisma.user.delete({ where: { id } });
  emitDataChanged('users', { id, deleted: true });
  res.status(204).send();
});

router.get('/school-coordinators', requireAuth, requireSchoolAccount, async (req: AuthRequest, res) => {
  const currentUser = await prisma.user.findUnique({ where: { id: req.auth!.userId }, select: { id: true, schoolId: true } });
  if (!currentUser?.schoolId) return res.json([]);
  const coordinators = await prisma.user.findMany({
    where: req.auth!.role === 'ADMIN' ? { schoolId: currentUser.schoolId } : { id: currentUser.id },
    orderBy: { createdAt: 'desc' },
    include: masterUserInclude,
  });
  res.json(coordinators.map(formatAppUser));
});

router.post('/school-coordinators', requireAuth, requireSchoolAccount, requireRole(AppRole.ADMIN), async (req: AuthRequest, res) => {
  const currentUser = await prisma.user.findUnique({ where: { id: req.auth!.userId }, include: masterUserInclude });
  if (!currentUser) return res.status(404).json({ message: 'User profile not found.' });
  const schema = z.object({
    name: z.string().min(2),
    username: z.string().min(3),
    email: z.string().email(),
    password: z.string().min(6),
    phone: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Valid name, username, email and password (min 6 chars) are required.', issues: parsed.error.issues });
  }
  try {
    const roleId = await getRoleId(RoleName.TEACHER);
    const created = await prisma.user.create({
      data: {
        name: parsed.data.name,
        username: parsed.data.username,
        email: parsed.data.email,
        phone: parsed.data.phone || currentUser.phone,
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
        roleId,
        accountType: AccountType.SCHOOL,
        status: 'ACTIVE',
        schoolId: currentUser.schoolId,
        districtId: currentUser.districtId,
        regionId: currentUser.regionId,
      },
      include: fullInclude,
    });
    const out = serializeUser(created);
    emitDataChanged('users', out);
    res.status(201).json(out);
  } catch {
    res.status(409).json({ message: 'Username or email address is already in use by another account.' });
  }
});

export default router;
