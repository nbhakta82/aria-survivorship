// Run: node --test tests_tools/test_team.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTeam } from '../src/host/team.js';

const now = new Date('2026-12-22T12:00:00Z');
const sha = 'a'.repeat(40);
const issue = (number, extra) => ({
  number, title: `[check-out] pdf: tidy <b>fields</b>`, comments: 0, assignees: [{ login: 'ben' }],
  created_at: '2026-12-01T00:00:00Z', html_url: `https://github.com/o/r/issues/${number}`,
  body: '```json\n{"area":"pdf","branch":"work/pdf-ben-261201","agent":"Claude"}\n```', ...extra,
});
const routes = {
  '/issues?': [issue(1), issue(2, { body: 'hand edited', html_url: 'javascript:alert(1)' })],
  '/pulls?': [
    { number: 5, title: 'x', user: { login: 'amy' }, html_url: 'https://github.com/o/r/pull/5',
      head: { ref: 'b', repo: { full_name: 'o/r' } }, updated_at: '2026-12-22T00:00:00Z' },
    { number: 6, title: 'fork', user: { login: 'eve' }, html_url: 'https://evil.example/6',
      head: { ref: 'b', repo: { full_name: 'eve/r' } } },
  ],
  '/commits?': [{ commit: { message: 'first\n\nmore', committer: { date: '2026-12-21T00:00:00Z' },
    author: { name: 'Amy' } }, author: null, html_url: 'https://github.com/o/r/commit/1' }],
  '/branches?': [{ name: 'work/pdf-ben-261201', commit: { sha } }],
  [`/commits/${sha}`]: { commit: { committer: { date: '2026-12-22T10:00:00Z' } } },
};
const ok = async (url) => {
  const path = url.replace('https://api.github.com/repos/o/r', '');
  const hit = Object.keys(routes).find((k) => path.startsWith(k));
  return { ok: true, json: async () => routes[hit] };
};
const fail = (status, remaining) => async () =>
  ({ ok: false, status, headers: new Map([['x-ratelimit-remaining', remaining]]) });

function storage() {
  const data = new Map();
  globalThis.sessionStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}

test('check-outs, pulls and recent changes', async () => {
  storage();
  const team = await loadTeam({ owner: 'o', repo: 'r', fetchImpl: ok, now });
  const [first, second] = team.checkouts;
  assert.deepEqual([first.area, first.person, first.agent, first.stale, first.lastActivity],
    ['pdf', 'ben', 'Claude', false, '2026-12-22T10:00:00Z']);
  assert.equal(first.avatar, 'https://github.com/ben.png?size=64');
  assert.deepEqual([second.area, second.stale, second.issueUrl], ['pdf', true, '']);
  assert.equal(team.pulls[0].previewUrl, 'https://o.github.io/r/pr/5/');
  assert.deepEqual([team.pulls[1].previewUrl, team.pulls[1].url], ['', '']);
  assert.deepEqual([team.recent[0].message, team.recent[0].person], ['first', 'Amy']);
  assert.equal(team.error, null);
});

test('cached for 60 s, then older data is kept when rate limited', async () => {
  storage();
  await loadTeam({ owner: 'o', repo: 'r', fetchImpl: ok, now });
  const soon = await loadTeam({ owner: 'o', repo: 'r', fetchImpl: fail(500), now: new Date(+now + 30e3) });
  assert.equal(soon.error, null);
  const later = await loadTeam({ owner: 'o', repo: 'r', fetchImpl: fail(403, '0'), now: new Date(+now + 90e3) });
  assert.equal(later.rateLimited, true);
  assert.equal(later.checkouts.length, 2);
});

test('missing repository, and no sessionStorage', async () => {
  delete globalThis.sessionStorage;
  const team = await loadTeam({ owner: 'o', repo: 'r', fetchImpl: fail(404), now });
  assert.deepEqual([team.checkouts, team.rateLimited], [[], false]);
  assert.match(team.error, /not on GitHub/);
});
