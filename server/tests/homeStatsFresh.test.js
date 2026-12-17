const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createCache } = require('../utils/publicStats');

const route = fs.readFileSync(path.join(__dirname, '..', 'routes/publicRoutes.js'), 'utf8');

test('home stats refresh within minutes, not ten', () => {
  assert.match(route, /STATS_CACHE_SECONDS\) \|\| 120/);
  assert.match(route, /createCache\(STATS_CACHE_SECONDS \* 1000\)/);
  assert.match(route, /Cache-Control', 'public, max-age=60'/);
});

test('old stat names carry the same clean numbers as the new ones', () => {
  assert.match(route, /activeJobsCount: hero\.openJobs/);
  assert.match(route, /companiesCount: hero\.companiesHiring/);
  assert.match(route, /jobseekersCount: hero\.students/);
});

test('a 2 minute cache serves a number, then recounts after it expires', async () => {
  let now = 0, n = 0;
  const c = createCache(120000, () => now);
  assert.strictEqual(await c.get(async () => ++n), 1);
  now = 119000; assert.strictEqual(await c.get(async () => ++n), 1);
  now = 121000; assert.strictEqual(await c.get(async () => ++n), 2);
});

test('jobs today and this week use the same public filter as open jobs', async () => {
  const { computeHeroStats } = require('../utils/publicStats');
  const filters = [];
  const q = (v) => ({ select: () => ({ lean: async () => v }), lean: async () => v });
  const Job = {
    countDocuments: async (f) => { filters.push(f); return 3; },
    distinct: async () => [],
  };
  const User = { find: () => q([]), countDocuments: async () => 0 };
  const Role = { findOne: () => q(null) };
  const r = await computeHeroStats({ User, Job, Role });
  assert.strictEqual(r.jobsPostedToday, 3);
  assert.strictEqual(r.newJobsThisWeek, 3);
  assert.strictEqual(filters.length, 3);
  assert.ok(filters.every((f) => f.status === 'active' && f.$and && f.recruiter));
  assert.ok(filters[1].createdAt.$gte && filters[2].createdAt.$gte);
});
