import { prisma } from '../lib/prisma.js';
import { resolveDistrictAndRegion } from '../lib/masterRoles.js';

export const normalizeSchoolValue = (value: string | null | undefined) =>
  (value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

export function schoolIdentityKey(input: { udiseCode?: string | null; schoolName?: string | null; district?: string | null; state?: string | null }) {
  const udise = normalizeSchoolValue(input.udiseCode);
  return udise ? `udise:${udise}` : `school:${JSON.stringify([normalizeSchoolValue(input.schoolName), normalizeSchoolValue(input.district), normalizeSchoolValue(input.state)])}`;
}

export async function ensureSchoolForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, schoolId: true },
  });
  return user?.schoolId || null;
}

export async function findOrCreateSchool(input: {
  name: string;
  udiseCode?: string | null;
  schoolType?: string | null;
  board?: string | null;
  medium?: string | null;
  establishedYear?: string | null;
  address?: string | null;
  cityVillage?: string | null;
  district?: string | null;
  state?: string | null;
  pinCode?: string | null;
  principalName?: string | null;
  principalPhone?: string | null;
  principalEmail?: string | null;
  contactPhone?: string | null;
}) {
  const name = input.name.trim();
  const udiseCode = input.udiseCode?.trim() || null;
  const identityKey = schoolIdentityKey({ udiseCode, schoolName: name, district: input.district, state: input.state });
  const { districtId, regionId } = await resolveDistrictAndRegion(input.district, input.state);

  const existing = await prisma.school.findFirst({
    where: {
      OR: [
        ...(udiseCode ? [{ udiseCode }] : []),
        { identityKey },
        { name: { equals: name, mode: 'insensitive' } },
      ],
    },
  });

  if (existing) {
    return prisma.school.update({
      where: { id: existing.id },
      data: {
        ...(input.schoolType ? { schoolType: input.schoolType } : {}),
        ...(input.board ? { board: input.board } : {}),
        ...(input.medium ? { medium: input.medium } : {}),
        ...(input.establishedYear !== undefined ? { establishedYear: input.establishedYear || null } : {}),
        ...(input.address ? { address: input.address } : {}),
        ...(input.cityVillage ? { cityVillage: input.cityVillage } : {}),
        ...(input.pinCode ? { pinCode: input.pinCode } : {}),
        ...(input.principalName !== undefined ? { principalName: input.principalName || null } : {}),
        ...(input.principalPhone !== undefined ? { principalPhone: input.principalPhone || null } : {}),
        ...(input.principalEmail !== undefined ? { principalEmail: input.principalEmail || null } : {}),
        ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone || null } : {}),
        ...(districtId ? { districtId } : {}),
        ...(regionId ? { regionId } : {}),
      },
    });
  }

  return prisma.school.create({
    data: {
      identityKey,
      udiseCode,
      name,
      schoolType: input.schoolType || null,
      board: input.board || null,
      medium: input.medium || null,
      establishedYear: input.establishedYear || null,
      address: input.address || null,
      cityVillage: input.cityVillage || null,
      pinCode: input.pinCode || null,
      districtId,
      regionId,
      principalName: input.principalName || null,
      principalPhone: input.principalPhone || null,
      principalEmail: input.principalEmail || null,
      contactPhone: input.contactPhone || null,
    },
  });
}

export async function ensureSchoolForEvent(input: {
  schoolId?: string | null;
  schoolName: string;
  district?: string | null;
  state?: string | null;
  udiseCode?: string | null;
}) {
  if (input.schoolId) {
    const found = await prisma.school.findUnique({ where: { id: input.schoolId }, select: { id: true } });
    if (found) return found.id;
  }
  const school = await findOrCreateSchool({
    name: input.schoolName,
    udiseCode: input.udiseCode,
    district: input.district,
    state: input.state,
  });
  return school.id;
}
