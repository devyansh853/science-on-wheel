import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessEvent, canAccessParticipant, participantSchema, programSchema, readinessProblems, readinessSchema, sessionSchema } from './educationValidation.js';

test('school name never substitutes for approved registration; ownership is separate', () => {
  assert.equal(canAccessEvent('USER', 'School A', 'School A', false), false);
  assert.equal(canAccessEvent('USER', 'School A', 'School B', true), false);
  assert.equal(canAccessEvent('USER', null, 'School A', true), false);
  assert.equal(canAccessEvent('USER', 'School A', 'School A', true), true);
  assert.equal(canAccessEvent('ADMIN', null, 'School B', false), true);
  assert.equal(canAccessParticipant('USER', 'a', 'b'), false);
  assert.equal(canAccessParticipant('USER', 'a', 'a'), true);
  assert.equal(canAccessParticipant('ADMIN', 'a', 'b'), true);
});
test('profiles reject injected school fields and invalid kinds', () => {
  assert.equal(participantSchema.safeParse({ name: 'Student', kind: 'STUDENT', schoolName: 'Forged' }).success, false);
  assert.equal(participantSchema.safeParse({ name: 'Student', kind: 'ADMIN' }).success, false);
  assert.equal(participantSchema.safeParse({ name: '  ', kind: 'STUDENT' }).success, false);
  assert.equal(participantSchema.safeParse({ name: 'Teacher', kind: 'TEACHER', subject: 'Physics' }).success, true);
});
test('programme and session scores enforce educational bounds and unique attendees', () => {
  const session = { experimentId: 'exp', participantIds: ['one'], durationMins: 30, effectiveness: 4 };
  assert.equal(sessionSchema.safeParse(session).success, true);
  assert.equal(sessionSchema.safeParse({ ...session, participantIds: ['one', 'one'] }).success, false);
  assert.equal(sessionSchema.safeParse({ ...session, durationMins: 0 }).success, false);
  assert.equal(sessionSchema.safeParse({ ...session, effectiveness: 6 }).success, false);
  assert.equal(programSchema.safeParse({ experimentId: 'exp', sequence: 1, objectives: 'Observe refraction', durationMins: 20 }).success, true);
});
test('readiness requires programme, active experiments, safety and evidenced reviews', () => {
  const items = [{ experiment: { isActive: true, safety: 'Supervised demonstration' } }];
  const checks = ['SAFETY', 'MATERIALS'].map(category => ({ category, completed: true, evidence: 'Reviewed by facilitator' }));
  assert.deepEqual(readinessProblems(items, checks), []);
  assert.equal(readinessProblems([], checks).length, 1);
  assert.equal(readinessProblems([{ experiment: { isActive: false, safety: '' } }], checks).length, 2);
  assert.equal(readinessProblems(items, [{ category: 'SAFETY', completed: true, evidence: ' ' }]).length, 2);
  assert.equal(readinessSchema.safeParse({ category: 'SAFETY', completed: true, evidence: ' ' }).success, false);
});
