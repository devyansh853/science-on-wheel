import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import type { AddressInfo } from 'node:net';
import { createEngagementRouter } from '../routes/engagement.js';
import { assignmentScope, certificateEligible, resourceInput, assignmentInput, submissionInput, reviewInput, safeLearningUrl, verificationPayload } from './engagementPolicy.js';

// All route tests inject a fake database; no database connection or migrations occur.
async function request(db: any, role: 'USER' | 'ADMIN', path: string, body?: unknown) {
  const app = express(); app.use(express.json());
  app.use('/engagement', createEngagementRouter(db, async (req, _res, next) => { (req as AuthRequest).auth = { userId: 'owner-1', role }; next(); }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/engagement${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  } finally { await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve())); }
}
test('learning links reject active protocols, credential tricks and off-allowlist origins', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'http://youtube.com/a', 'https://youtube.com.evil.example/a', 'https://evil.example/?next=youtube.com', 'https://user:pass@youtube.com/', 'https://youtube.com:8443/', 'https://localhost/']) assert.equal(safeLearningUrl(url), false, url);
  assert.equal(safeLearningUrl('https://phet.colorado.edu/en/simulations'), true);
});
test('payloads reject mass assignment, invalid phase, missing video URL and invalid score', () => {
  const resource = { title: 'Worksheet', kind: 'TEXT', subject: 'Physics', body: 'Observe and reflect', safetyLevel: 'SUPERVISED' };
  assert.equal(resourceInput.safeParse(resource).success, true);
  assert.equal(resourceInput.safeParse({ ...resource, authorId: 'someone-else' }).success, false);
  assert.equal(resourceInput.safeParse({ ...resource, kind: 'VIDEO' }).success, false);
  assert.equal(submissionInput.safeParse({ participantId: 'p', response: 'answer', score: 100 }).success, false);
  assert.equal(reviewInput.safeParse({ score: -1, review: 'No' }).success, false);
  assert.equal(assignmentInput.safeParse({ eventId: 'e', title: 'A', instructions: 'B', phase: 'ANY', maxScore: 100 }).success, false);
});
test('assignment visibility is approved-registration scoped, never schoolName-only', () => {
  assert.deepEqual(assignmentScope('owner-1'), { isPublished: true, event: { registrations: { some: { userId: 'owner-1', status: 'APPROVED' } } } });
});
test('eligibility requires both completed event and PRESENT attendance', () => {
  assert.equal(certificateEligible('COMPLETED', 'PRESENT'), true);
  assert.equal(certificateEligible('IN_PROGRESS', 'PRESENT'), false);
  assert.equal(certificateEligible('COMPLETED', 'ABSENT'), false);
  assert.equal(certificateEligible('COMPLETED'), false);
});
test('public verification projects only validity title and dates', async () => {
  const certificate = { title: 'Participation', issuedAt: new Date('2026-01-01'), revokedAt: null, participant: { name: 'PRIVATE', email: 'PRIVATE', schoolName: 'PRIVATE' }, revocationReason: 'PRIVATE' };
  assert.deepEqual(Object.keys(verificationPayload(certificate)).sort(), ['issuedAt', 'revokedAt', 'title', 'type', 'valid']);
  const result = await request({ certificate: { findUnique: async (args: any) => { assert.deepEqual(args.select, { title: true, issuedAt: true, revokedAt: true }); return certificate; } } }, 'USER', '/verify/37a76d94-3a6b-4aaa-9c5a-601f46fdcceb');
  assert.equal(result.status, 200); assert.equal(JSON.stringify(result.data).includes('PRIVATE'), false);
});
test('USER cannot create resources, issue certificates, send announcements or review', async () => {
  for (const path of ['/resources', '/certificates', '/announcements', '/submissions/id/review']) {
    assert.equal((await request({}, 'USER', path, {})).status, 403);
  }
});
test('USER resources require published assignment scope and published resource', async () => {
  const result = await request({ learningResource: { findMany: async (args: any) => { assert.deepEqual(args.where, { isPublished: true, assignments: { some: assignmentScope('owner-1') } }); return []; } } }, 'USER', '/resources');
  assert.equal(result.status, 200);
});
test('submission denies a participant not owned by coordinator', async () => {
  let written = false;
  const result = await request({ learningAssignment: { findFirst: async (args: any) => { assert.deepEqual(args.where, { id: 'a', ...assignmentScope('owner-1') }); return { id: 'a' }; } }, participant: { findFirst: async (args: any) => { assert.equal(args.where.ownerId, 'owner-1'); return null; } }, assignmentSubmission: { upsert: async () => { written = true; } } }, 'USER', '/assignments/a/submissions', { participantId: 'other', response: 'Response' });
  assert.equal(result.status, 404); assert.equal(written, false);
});
test('submission denies unpublished or unapproved assignment even for owned participant', async () => {
  const result = await request({ learningAssignment: { findFirst: async () => null }, participant: { findFirst: async () => ({ id: 'p', ownerId: 'owner-1' }) } }, 'USER', '/assignments/a/submissions', { participantId: 'p', response: 'Response' });
  assert.equal(result.status, 404);
});
test('review rejects a score above assignment maximum before mutation', async () => {
  const tx = { assignmentSubmission: { findUnique: async () => ({ assignment: { maxScore: 10 }, participant: { ownerId: 'owner-1' } }) } };
  const result = await request({ $transaction: async (fn: any) => fn(tx) }, 'ADMIN', '/submissions/s/review', { score: 11, review: 'Feedback' });
  assert.equal(result.status, 400);
});
test('certificate reissue returns existing record without notifications or writes', async () => {
  const existing = { id: 'cert', revokedAt: '2026-01-02' };
  const tx = { certificate: { findUnique: async () => existing } };
  const result = await request({ $transaction: async (fn: any) => fn(tx) }, 'ADMIN', '/certificates', { participantId: 'p', eventId: 'e', title: 'Title' });
  assert.deepEqual(result.data, existing);
});
test('certificate route rejects ineligible attendance', async () => {
  const tx = { certificate: { findUnique: async () => null }, attendance: { findUnique: async () => ({ status: 'ABSENT', event: { status: 'COMPLETED' } }) } };
  const result = await request({ $transaction: async (fn: any) => fn(tx) }, 'ADMIN', '/certificates', { participantId: 'p', eventId: 'e', title: 'Title' });
  assert.equal(result.status, 400);
});
test('read receipts only update the current user unread delivery', async () => {
  const result = await request({ messageDelivery: { updateMany: async (args: any) => { assert.deepEqual(args.where, { id: 'delivery', userId: 'owner-1', readAt: null }); return { count: 0 }; } } }, 'USER', '/inbox/delivery/read', {});
  assert.equal(result.status, 200);
});
test('USER certificate list only selects owned participant certificates', async () => {
  const result = await request({ certificate: { findMany: async (args: any) => { assert.deepEqual(args.where, { participant: { ownerId: 'owner-1' } }); return []; } } }, 'USER', '/certificates');
  assert.equal(result.status, 200);
});
test('eligible certificate issuance writes a single owner inbox notification in the transaction', async () => {
  let created = 0, notified = 0;
  const tx = { certificate: { findUnique: async () => null, create: async (args: any) => { created++; assert.equal(args.data.issuedBy, 'owner-1'); return { id: 'cert' }; } }, attendance: { findUnique: async () => ({ status: 'PRESENT', event: { status: 'COMPLETED' }, participant: { ownerId: 'coordinator' } }) }, announcement: { create: async (args: any) => { notified++; assert.deepEqual(args.data.deliveries.create, [{ userId: 'coordinator' }]); return {}; } } };
  const result = await request({ $transaction: async (fn: any) => fn(tx) }, 'ADMIN', '/certificates', { participantId: 'p', eventId: 'e', title: 'Title' });
  assert.equal(result.status, 200); assert.equal(created, 1); assert.equal(notified, 1);
});
test('concurrent certificate duplicate returns the durable existing certificate', async () => {
  const result = await request({ $transaction: async () => { throw { code: 'P2002' }; }, certificate: { findUnique: async () => ({ id: 'winner' }) } }, 'ADMIN', '/certificates', { participantId: 'p', eventId: 'e', title: 'Title' });
  assert.equal(result.status, 200); assert.equal(result.data.id, 'winner');
});
