import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AccountType } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AppRole, toAccountType, toAppRole } from '../lib/masterRoles.js';

export type AuthRequest = Request & {
  auth?: {
    userId: string;
    role: AppRole;
    roleName: string;
    accountType?: AccountType;
    schoolId?: string | null;
    regionId?: string | null;
    districtId?: string | null;
  };
};

const secret: string = process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'development-secret-change-me' : '');
if (secret.length < 32 || (secret === 'development-secret-change-me' && process.env.NODE_ENV !== 'test')) {
  throw new Error('JWT_SECRET must be configured with at least 32 random characters before the API starts.');
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return res.status(401).json({ message: 'Authentication required.' });
  let userId: string;
  try {
    const payload = jwt.verify(token, secret);
    if (typeof payload === 'string' || typeof payload.userId !== 'string') throw new Error('Invalid identity');
    userId = payload.userId;
  } catch {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        accountType: true,
        schoolId: true,
        regionId: true,
        districtId: true,
        Role: { select: { name: true } },
      },
    });
    if (!user || user.status !== 'ACTIVE') return res.status(401).json({ message: 'Account is unavailable or inactive.' });
    const roleName = user.Role.name;
    req.auth = {
      userId: user.id,
      role: toAppRole(roleName),
      roleName,
      accountType: toAccountType(user.accountType, roleName),
      schoolId: user.schoolId,
      regionId: user.regionId,
      districtId: user.districtId,
    };
    next();
  } catch (error) {
    next(error);
  }
}

/** School profiles, rosters, and attendance are unavailable to student accounts. */
export function requireSchoolAccount(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.auth?.role === 'ADMIN' || req.auth?.accountType === AccountType.SCHOOL) return next();
  return res.status(403).json({ message: 'A school account is required for this operation.' });
}

export function requireRole(role: AppRole) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (req.auth?.role !== role) return res.status(403).json({ message: 'You do not have permission for this operation.' });
    next();
  };
}
