import { Router } from 'express';
import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { AccountType, RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { recordLogin } from '../services/activity.js';
import { formatAppUser, getRoleId, masterUserInclude, toAppRole } from '../lib/masterRoles.js';
import { findOrCreateSchool } from '../services/schoolIdentity.js';
import { registrationStates, registrationDistricts } from '../data/indiaLocations.js';
import { indiaGovtSchools, stateGovtSchoolTemplates, commonGovtSchoolTemplates } from '../data/indiaGovtSchools.js';

const router = Router();
const secret: string = process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'development-secret-change-me' : '');
if (secret.length < 32 || (secret === 'development-secret-change-me' && process.env.NODE_ENV !== 'test')) {
  throw new Error('JWT_SECRET must be configured with at least 32 random characters before the API starts.');
}
const loginSchema = z.object({ username: z.string().min(1), password: z.string().min(1) });
const studentSignupSchema = z.object({
  username: z.string().trim().min(3),
  email: z.string().trim().email(),
  password: z.string().min(6),
  name: z.string().trim().min(2),
}).strict();

const registrationCities: Record<string, string[]> = {
  Maharashtra: ['Ahmednagar', 'Amravati', 'Chhatrapati Sambhajinagar', 'Chandrapur', 'Jalgaon', 'Kolhapur', 'Latur', 'Mumbai', 'Nagpur', 'Nashik', 'Navi Mumbai', 'Pune', 'Solapur', 'Thane', 'Wardha'],
  Delhi: ['New Delhi'],
  'Uttar Pradesh': ['Agra', 'Aligarh', 'Ayodhya', 'Bareilly', 'Ghaziabad', 'Gorakhpur', 'Kanpur', 'Lucknow', 'Mathura', 'Meerut', 'Prayagraj', 'Varanasi'],
};

const DISTRICT_PLACE_ALIASES: Record<string, Record<string, string>> = {
  Maharashtra: {
    Ahilyanagar: 'Ahmednagar',
    'Chhatrapati Sambhajinagar': 'Aurangabad',
    Dharashiv: 'Osmanabad',
  },
};

function getDistrictsWithAliases(): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [st, list] of Object.entries(registrationDistricts)) {
    const aliases = DISTRICT_PLACE_ALIASES[st];
    if (!aliases) {
      result[st] = list;
      continue;
    }
    const replaceMap = new Map(Object.entries(aliases).map(([official, oldName]) => [oldName, official]));
    result[st] = [...new Set(list.map(name => replaceMap.get(name) || name))].sort((a, b) => a.localeCompare(b, 'en'));
  }
  return result;
}

let cachedPlaces: Record<string, Record<string, string[]>> | null = null;
function getIndiaPlaces(): Record<string, Record<string, string[]>> {
  if (!cachedPlaces) {
    cachedPlaces = JSON.parse(readFileSync(new URL('../../data/indiaPlaces.json', import.meta.url), 'utf8'));
  }
  return cachedPlaces!;
}

let cachedCitiesSummary: Record<string, string[]> | null = null;
function getCitiesSummary(): Record<string, string[]> {
  if (!cachedCitiesSummary) {
    const places = getIndiaPlaces();
    const out: Record<string, string[]> = {};
    for (const [st, dmap] of Object.entries(places)) {
      const merged = new Set<string>();
      for (const base of registrationCities[st] || []) merged.add(base);
      for (const d of Object.keys(dmap)) merged.add(d);
      out[st] = [...merged].sort((a, b) => a.localeCompare(b, 'en'));
    }
    cachedCitiesSummary = out;
  }
  return cachedCitiesSummary;
}

router.get('/registration-options', async (_req, res) => {
  const [masterSchools, masterStates, masterRegions, masterDistricts] = await Promise.all([
    prisma.school.findMany({
      select: {
        id: true,
        name: true,
        udiseCode: true,
        District: { select: { name: true } },
        Region: { select: { name: true, State: { select: { name: true } } } },
      },
      orderBy: { name: 'asc' },
      take: 500,
    }),
    prisma.state.findMany({ select: { id: true, name: true, code: true }, orderBy: { name: 'asc' } }),
    prisma.region.findMany({ select: { id: true, name: true, stateId: true }, orderBy: { name: 'asc' } }),
    prisma.district.findMany({ select: { id: true, name: true, regionId: true }, orderBy: { name: 'asc' } }),
  ]);

  const schools = masterSchools.map(s => ({
    id: s.id,
    schoolName: s.name,
    udiseCode: s.udiseCode || undefined,
    district: s.District?.name || undefined,
    state: s.Region?.State?.name || undefined,
  }));

  res.json({
    schools,
    govtSchools: indiaGovtSchools,
    stateGovtSchoolTemplates,
    commonGovtSchoolTemplates,
    states: registrationStates,
    districts: getDistrictsWithAliases(),
    cities: getCitiesSummary(),
    master: { states: masterStates, regions: masterRegions, districts: masterDistricts },
  });
});

router.get('/registration-places', (req, res) => {
  const state = typeof req.query.state === 'string' ? req.query.state.trim().slice(0, 100) : '';
  const district = typeof req.query.district === 'string' ? req.query.district.trim().slice(0, 100) : '';
  const allPlaces = getIndiaPlaces();
  const stateMap = allPlaces[state] || {};
  const mappedDistrict = DISTRICT_PLACE_ALIASES[state]?.[district] || district;
  const places = stateMap[district] || stateMap[mappedDistrict] || [];
  res.json({ state, district, places });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Username and password are required.' });
  const loginInput = parsed.data.username.trim();
  const account = await prisma.user.findFirst({
    where: {
      OR: [
        { username: loginInput },
        { email: loginInput },
      ],
    },
    include: masterUserInclude,
  });
  if (!account || account.status !== 'ACTIVE' || !(await bcrypt.compare(parsed.data.password, account.passwordHash))) {
    return res.status(401).json({ message: 'Invalid username or password.' });
  }
  const formatted = formatAppUser(account);
  const token = jwt.sign({ userId: account.id, role: formatted.role, roleName: formatted.roleName }, secret, { expiresIn: '8h' });
  await recordLogin(account.id, req.headers['x-sow-session']);
  return res.json({ token, user: formatted });
});

router.post('/register-student', async (req, res) => {
  const parsed = studentSignupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'A valid name, username, email and password (min 6 characters) are required.', issues: parsed.error.issues });
  try {
    const { password, ...profile } = parsed.data;
    const roleId = await getRoleId(RoleName.STUDENT);
    const user = await prisma.user.create({
      data: {
        ...profile,
        passwordHash: await bcrypt.hash(password, 12),
        roleId,
        accountType: AccountType.STUDENT,
        status: 'ACTIVE',
      },
      include: masterUserInclude,
    });
    const formatted = formatAppUser(user);
    const token = jwt.sign({ userId: user.id, role: toAppRole(formatted.roleName), roleName: formatted.roleName }, secret, { expiresIn: '8h' });
    await recordLogin(user.id, req.headers['x-sow-session']);
    return res.status(201).json({ token, user: formatted });
  } catch {
    return res.status(409).json({ message: 'Username or email address is already registered.' });
  }
});

const registerSchoolSchema = z.object({
  username: z.string().trim().min(3),
  email: z.string().trim().email(),
  password: z.string().min(6),
  name: z.string().trim().min(2),
  schoolName: z.string().trim().min(2),
  udiseCode: z.string().regex(/^\d{11}$/, 'UDISE code must contain exactly 11 digits.'),
  schoolType: z.string().trim().min(1),
  board: z.string().trim().min(1),
  medium: z.string().trim().min(1),
  cityVillage: z.string().trim().min(1),
  district: z.string().trim().min(1),
  state: z.string().trim().min(1),
  pinCode: z.string().regex(/^\d{6}$/, 'PIN code must contain exactly 6 digits.'),
  establishedYear: z.string().optional().nullable(),
  address: z.string().trim().min(5),
  principalName: z.string().optional().nullable(),
  principalPhone: z.string().optional().nullable(),
  principalEmail: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
});

router.post('/register-school', async (req, res) => {
  const parsed = registerSchoolSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Please fill in all mandatory school registration fields.', issues: parsed.error.issues });
  }
  try {
    const data = parsed.data;
    const school = await findOrCreateSchool({
      name: data.schoolName,
      udiseCode: data.udiseCode,
      schoolType: data.schoolType,
      board: data.board,
      medium: data.medium,
      establishedYear: data.establishedYear,
      address: data.address,
      cityVillage: data.cityVillage,
      district: data.district,
      state: data.state,
      pinCode: data.pinCode,
      principalName: data.principalName,
      principalPhone: data.principalPhone,
      principalEmail: data.principalEmail,
      contactPhone: data.phone,
    });
    const roleId = await getRoleId(RoleName.TEACHER);
    const user = await prisma.user.create({
      data: {
        username: data.username,
        email: data.email,
        name: data.name,
        phone: data.phone || null,
        passwordHash: await bcrypt.hash(data.password, 12),
        roleId,
        accountType: AccountType.SCHOOL,
        status: 'ACTIVE',
        schoolId: school.id,
        districtId: school.districtId,
        regionId: school.regionId,
      },
      include: masterUserInclude,
    });
    const formatted = formatAppUser(user);
    const token = jwt.sign({ userId: user.id, role: formatted.role, roleName: formatted.roleName }, secret, { expiresIn: '8h' });
    await recordLogin(user.id, req.headers['x-sow-session']);
    return res.status(201).json({ token, user: formatted });
  } catch (e: any) {
    return res.status(409).json({ message: e?.code === 'P2002' ? 'Username or email address is already registered.' : (e?.message || 'Unable to register school.') });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  res.set('Cache-Control', 'private, no-store');
  const user = await prisma.user.findUnique({ where: { id: req.auth!.userId }, include: masterUserInclude });
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json(formatAppUser(user));
});

export default router;
