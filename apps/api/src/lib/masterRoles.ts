import { AccountType, RoleName } from '@prisma/client';
import { prisma } from './prisma.js';

export type AppRole = 'ADMIN' | 'USER';
export const AppRole = {
  ADMIN: 'ADMIN' as AppRole,
  USER: 'USER' as AppRole,
};

const ADMIN_ROLE_NAMES = new Set<string>(['SUPER_ADMIN', 'REGIONAL_ADMIN']);

export function toAppRole(roleName?: string | null): AppRole {
  return roleName && ADMIN_ROLE_NAMES.has(roleName) ? 'ADMIN' : 'USER';
}

export function toAccountType(accountType?: AccountType | null, roleName?: string | null): AccountType {
  if (accountType) return accountType;
  return roleName === 'STUDENT' ? AccountType.STUDENT : AccountType.SCHOOL;
}

let cachedRoles: Map<string, string> | null = null;
let cachedDistricts: Array<{ id: string; name: string; regionId: string; stateName: string }> | null = null;

export async function getRoleId(roleName: RoleName | string): Promise<string> {
  if (!cachedRoles) {
    const roles = await prisma.role.findMany({ select: { id: true, name: true } });
    cachedRoles = new Map(roles.map(r => [r.name, r.id]));
  }
  const id = cachedRoles.get(roleName);
  if (!id) throw new Error(`Master Role "${roleName}" is missing in database.`);
  return id;
}

export async function resolveDistrictAndRegion(districtName?: string | null, stateName?: string | null): Promise<{ districtId: string | null; regionId: string | null }> {
  if (!districtName?.trim()) return { districtId: null, regionId: null };
  if (!cachedDistricts || cachedDistricts.length < 100) {
    const rows = await prisma.district.findMany({
      select: { id: true, name: true, regionId: true, Region: { select: { State: { select: { name: true } } } } },
    });
    cachedDistricts = rows.map(r => ({ id: r.id, name: r.name, regionId: r.regionId, stateName: r.Region.State.name }));
  }
  const norm = districtName.trim().toLowerCase().replace(/\s+/g, ' ');
  const stateNorm = stateName?.trim().toLowerCase().replace(/\s+/g, ' ') || '';
  // Handle common renamed districts in Maharashtra and other states
  const aliases: Record<string, string> = {
    ahmednagar: 'ahilyanagar',
    aurangabad: stateNorm === 'bihar' ? 'aurangabad' : 'chhatrapati sambhajinagar',
    osmanabad: 'dharashiv',
    allahabad: 'prayagraj',
    faizabad: 'ayodhya',
    'mumbai suburban': 'mumbai suburban',
    mumbai: 'mumbai city',
  };
  const target = aliases[norm] || norm;
  const pool = stateNorm
    ? cachedDistricts.filter(d => d.stateName.toLowerCase() === stateNorm)
    : cachedDistricts;
  const searchPool = pool.length ? pool : cachedDistricts;
  const hit =
    searchPool.find(d => d.name.toLowerCase() === norm) ||
    searchPool.find(d => d.name.toLowerCase() === target) ||
    searchPool.find(d => d.name.toLowerCase().includes(target));
  return hit ? { districtId: hit.id, regionId: hit.regionId } : { districtId: null, regionId: null };
}

export function clearMasterLookupCaches() {
  cachedRoles = null;
  cachedDistricts = null;
}

/** Formats a Master User (+ Role + School + District + Region) into the exact API user object expected by the web app. */
export function formatAppUser(account: any) {
  const roleName: string = account.Role?.name || 'TEACHER';
  const role = toAppRole(roleName);
  const accountType = toAccountType(account.accountType, roleName);
  const school = account.School || null;
  const districtName = school?.District?.name || account.District?.name || null;
  const regionName = school?.Region?.name || account.Region?.name || null;
  const stateName = school?.Region?.State?.name || account.Region?.State?.name || (districtName ? 'Maharashtra' : null);

  return {
    id: account.id,
    username: account.username || account.email,
    email: account.email,
    name: account.name,
    role,
    roleName,
    accountType,
    schoolId: account.schoolId || null,
    schoolName: school?.name || null,
    regionId: account.regionId || school?.regionId || null,
    regionName,
    districtId: account.districtId || school?.districtId || null,
    district: districtName,
    state: stateName,
    phone: account.phone || school?.contactPhone || null,
    udiseCode: school?.udiseCode || null,
    schoolType: school?.schoolType || null,
    board: school?.board || null,
    medium: school?.medium || null,
    cityVillage: school?.cityVillage || null,
    pinCode: school?.pinCode || null,
    establishedYear: school?.establishedYear || null,
    address: school?.address || null,
    principalName: school?.principalName || null,
    principalPhone: school?.principalPhone || null,
    principalEmail: school?.principalEmail || null,
    isActive: account.status === 'ACTIVE',
    status: account.status,
    lastLoginAt: account.lastLoginAt || null,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

export const masterUserInclude = {
  Role: { select: { id: true, name: true } },
  District: { select: { id: true, name: true } },
  Region: { select: { id: true, name: true, State: { select: { name: true, code: true } } } },
  School: {
    include: {
      District: { select: { id: true, name: true } },
      Region: { select: { id: true, name: true, State: { select: { name: true, code: true } } } },
    },
  },
} as const;

export function formatAppExperiment(exp: any) {
  return {
    id: exp.id,
    subject: exp.subject,
    classRange: exp.targetGradeRange ?? null,
    name: exp.title,
    title: exp.title,
    topic: exp.topic ?? '',
    description: exp.description,
    objective: exp.objective ?? '',
    procedure: exp.procedure ?? '',
    materials: exp.materials ?? '',
    learningInfo: exp.learningInfo ?? '',
    safety: exp.safetyInstructions ?? null,
    safetyInstructions: exp.safetyInstructions ?? null,
    durationMins: exp.durationMinutes ?? null,
    durationMinutes: exp.durationMinutes ?? null,
    difficultyLevel: exp.difficultyLevel ?? null,
    riskLevel: exp.riskLevel ?? 'LOW',
    isActive: exp.isActive,
    createdAt: exp.createdAt,
    updatedAt: exp.updatedAt,
  };
}

export function formatAppEvent(ev: any) {
  const school = ev.School || null;
  const district = school?.District?.name || null;
  const state = school?.Region?.State?.name || (district ? 'Maharashtra' : null);
  return {
    id: ev.id,
    eventCode: ev.eventCode ?? null,
    title: ev.title || `Visit to ${school?.name || 'School'}`,
    schoolId: ev.schoolId,
    schoolName: school?.name || 'School',
    busId: ev.busId ?? null,
    busCode: ev.Bus?.busCode ?? null,
    district,
    state,
    scheduledDate: ev.eventDate ?? null,
    eventDate: ev.eventDate ?? null,
    expectedArrival: ev.startTime ?? null,
    startTime: ev.startTime ?? null,
    endTime: ev.endTime ?? null,
    expectedStudentCount: ev.expectedStudentCount ?? null,
    readinessPercentage: ev.readinessPercentage ?? 0,
    status: ev.status,
    experimentsFinalized: ev.experimentsFinalized,
    learningMaterialsReady: ev.learningMaterialsReady,
    description: ev.description ?? null,
    createdAt: ev.createdAt,
    updatedAt: ev.updatedAt,
    ...(ev._count ? { _count: { registrations: ev._count.EventRegistration ?? ev._count.registrations ?? 0 } } : {}),
    ...(ev.CompletionRequest ? {
      completionRequests: ev.CompletionRequest.map((cr: any) => ({
        status: cr.status,
        evidence: cr.evidence,
        requester: cr.User ? { name: cr.User.name, schoolName: school?.name || null } : undefined,
      })),
    } : {}),
  };
}

