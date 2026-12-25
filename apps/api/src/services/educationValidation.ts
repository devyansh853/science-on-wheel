import { z } from 'zod';

const text = (max: number) => z.string().trim().min(1).max(max);
export const idSchema = text(100);
export const participantSchema = z.object({ kind: z.enum(['STUDENT', 'TEACHER']), name: text(150), grade: z.string().trim().max(40).optional(), section: z.string().trim().max(40).optional(), subject: z.string().trim().max(120).optional(), ownerId: idSchema.optional() }).strict();
export const programSchema = z.object({ experimentId: idSchema, sequence: z.number().int().min(1).max(1000), objectives: text(3000), durationMins: z.number().int().min(1).max(480), targetGrade: z.string().trim().max(80).optional(), facilitator: z.string().trim().max(150).optional() }).strict();
export const readinessSchema = z.object({ category: z.enum(['SAFETY', 'MATERIALS']), completed: z.boolean(), evidence: text(3000) }).strict();
export const attendanceSchema = z.object({ participantId: idSchema, status: z.enum(['PRESENT', 'ABSENT', 'EXCUSED']) }).strict();
export const logSchema = z.object({ category: z.enum(['OBSERVATION', 'LEARNING', 'SAFETY']), note: text(3000) }).strict();
export const sessionSchema = z.object({ experimentId: idSchema, participantIds: z.array(idSchema).min(1).max(300).refine(ids => new Set(ids).size === ids.length, 'Duplicate participants are not allowed.'), durationMins: z.number().int().min(1).max(480), effectiveness: z.number().int().min(1).max(5), participantNote: z.string().trim().max(3000).optional() }).strict();
export const transitionSchema = z.object({ status: z.enum(['IN_PROGRESS', 'COMPLETED']) }).strict();
export function canAccessEvent(role: string, schoolName: string | null, eventSchool: string, approved: boolean) {
  return role === 'ADMIN' || (!!schoolName && schoolName === eventSchool && approved);
}
export function canAccessParticipant(role: string, userId: string, ownerId: string) { return role === 'ADMIN' || userId === ownerId; }
export function readinessProblems(items: { experiment: { isActive: boolean; safety: string | null } }[], checks: { category: string; completed: boolean; evidence: string | null }[]) {
  const problems: string[] = [];
  if (!items.length) problems.push('Assign at least one experiment to the programme.');
  if (items.some(item => !item.experiment.isActive)) problems.push('Replace inactive programme experiments.');
  if (items.some(item => !item.experiment.safety?.trim())) problems.push('Every programme experiment needs safety instructions before review.');
  for (const category of ['SAFETY', 'MATERIALS']) if (!checks.some(check => check.category === category && check.completed && check.evidence?.trim())) problems.push(`${category === 'SAFETY' ? 'Safety review' : 'Materials checklist'} requires completion and evidence.`);
  return problems;
}
