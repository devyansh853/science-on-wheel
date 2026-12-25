import { z } from 'zod';

export const safeLearningUrl = (value: string) => {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && ['youtube.com', 'www.youtube.com', 'youtu.be', 'www.khanacademy.org', 'khanacademy.org', 'ncert.nic.in', 'www.ncert.nic.in', 'diksha.gov.in', 'phet.colorado.edu'].includes(u.hostname) && (!u.port || u.port === '443'); } catch { return false; }
};
const text = (max: number) => z.string().trim().min(1).max(max);
export const resourceInput = z.object({ title: text(180), kind: z.enum(['WORKSHEET', 'VIDEO', 'TEXT']), subject: text(80), grade: z.string().trim().max(40).nullable().optional(), url: z.union([z.literal(''), z.string().max(2000).refine(safeLearningUrl, 'Use an HTTPS link from the supported learning sites.')]).nullable().optional(), body: text(30000), safetyLevel: z.enum(['LOW_RISK', 'SUPERVISED', 'DEMONSTRATION_ONLY']), isPublished: z.boolean().default(false) }).strict().refine(x => x.kind !== 'VIDEO' || !!x.url, 'Video resources require an approved link.');
export const assignmentInput = z.object({ eventId: text(100), resourceId: text(100).nullable().optional(), title: text(180), instructions: text(10000), phase: z.enum(['PRE', 'POST', 'FOLLOW_UP']), dueAt: z.string().datetime().nullable().optional(), maxScore: z.number().int().min(1).max(1000), isPublished: z.boolean().default(false) }).strict();
export const submissionInput = z.object({ participantId: text(100), response: text(20000) }).strict();
export const reviewInput = z.object({ score: z.number().int().min(0).max(1000), review: text(10000) }).strict();
export const certificateTypes = ['TOP_STUDENT', 'TEACHER_VOLUNTEER', 'SCHOOL_PARTICIPATION'] as const;
export type CertificateType = typeof certificateTypes[number];
export const certificateInput = z.object({ participantId: text(100), eventId: text(100), title: text(180), holderName: z.string().trim().min(1).max(180).optional(), type: z.enum(certificateTypes).default('SCHOOL_PARTICIPATION'), adminOverride: z.boolean().default(false) }).strict();
export const announcementInput = z.object({ title: text(180), body: text(10000), kind: z.enum(['ANNOUNCEMENT', 'REMINDER']), userIds: z.array(text(100)).max(500).default([]), eventId: text(100).optional() }).strict().refine(x => !!x.eventId || x.userIds.length > 0, 'Choose recipients or an event.');
export const assignmentScope = (userId: string) => ({ isPublished: true, event: { registrations: { some: { userId, status: 'APPROVED' as const } } } });
export function certificateEligible(eventStatus: string, attendanceStatus?: string) { return eventStatus === 'COMPLETED' && attendanceStatus === 'PRESENT'; }
const marker = /^\[(TOP_STUDENT|TEACHER_VOLUNTEER|SCHOOL_PARTICIPATION)\]\s*/;
export function certificateDisplayTitle(title: string = '') { return title.replace(marker, ''); }
export function certificateType(title: string = ''): CertificateType { return (title.match(marker)?.[1] as CertificateType | undefined) || 'SCHOOL_PARTICIPATION'; }
export function verificationPayload(c: { title: string; issuedAt: Date; revokedAt: Date | null }) { return { valid: c.revokedAt === null, type: certificateType(c.title), title: certificateDisplayTitle(c.title), issuedAt: c.issuedAt, revokedAt: c.revokedAt }; }
