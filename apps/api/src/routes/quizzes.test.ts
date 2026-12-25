import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyLeaderboardEntries, dayBounds } from './quizzes.js';
import { createApp } from '../app.js';
import { once } from 'node:events';

test('quiz daily bounds respect timezone date boundaries', () => {
  const { start, end } = dayBounds('2026-01-02', 'Asia/Kolkata');
  assert.equal(start.toISOString(), '2026-01-01T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-01-02T18:30:00.000Z');
});

test('quiz leaderboard empty state has no entries or rank', () => {
  assert.deepEqual(dailyLeaderboardEntries([], 'current-user'), { currentUser: null, entries: [] });
});

test('quiz leaderboard returns learner labels and never identity fields', () => {
  const result = dailyLeaderboardEntries([
    { userId: 'other-user', score: 9, total: 10, createdAt: new Date('2026-01-02T10:00:00Z') },
    { userId: 'current-user', score: 8, total: 10, createdAt: new Date('2026-01-02T11:00:00Z') }
  ], 'current-user');
  assert.equal(result.currentUser?.rank, 2);
  assert.deepEqual(result.entries.map(entry => ({ rank: entry.rank, label: entry.label, percentage: entry.percentage })), [{ rank: 1, label: 'Learner 1', percentage: 90 }, { rank: 2, label: 'You', percentage: 80 }]);
  assert.ok(!JSON.stringify(result).includes('other-user'));
  assert.ok(!Object.keys(result.entries[0]).some(key => ['email', 'schoolName', 'userId'].includes(key)));
});

test('quiz history and leaderboard require an authenticated role', async () => {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  try {
    for (const path of ['/api/quizzes/history', '/api/quizzes/leaderboard/daily']) {
      const response: globalThis.Response = await fetch(`http://127.0.0.1:${address.port}${path}`);
      assert.equal(response.status, 401);
    }
  } finally { server.close(); }
});
