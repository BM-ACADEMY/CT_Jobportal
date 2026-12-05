const test = require('node:test');
const assert = require('node:assert/strict');
const { assess, nudgeDue } = require('../utils/subscriberHealth');
const { runSubscriberAgent } = require('../cron/subscriberAgent');
const NOW = new Date('2026-12-10T06:00:00Z');
const d = (n) => new Date(NOW.getTime() + n * 86400000);
const plan = { name: 'Starter', price: 999 };
const paid = (x = {}) => ({ name: 'Anitha K', subscription: plan, subscriptionExpiry: d(20), lastLoginAt: d(-1), purchasedFeatures: [], ...x });

test('not paying: nothing to do', () => {
  assert.equal(assess({ name: 'A', subscription: { price: 0 }, purchasedFeatures: [] }, {}, NOW), null);
  assert.equal(assess({ name: 'A', subscription: plan, subscriptionExpiry: d(-1), purchasedFeatures: [] }, {}, NOW), null);
});

test('paying and active: ok, no nudge', () => {
  const a = assess(paid(), { isCompany: true, activeJobs: 2, pendingApplicants: 1 }, NOW);
  assert.equal(a.state, 'ok'); assert.equal(a.nudge, null);
});

test('states: pack ending, applicants waiting, no live job, idle (in that order of importance)', () => {
  const pack = { featureKey: 'sponsoredJob7', isActive: true, usageLeft: 1, expiresAt: d(3), purchasedAt: d(-20) };
  assert.equal(assess(paid({ purchasedFeatures: [pack] }), { isCompany: true, activeJobs: 0, pendingApplicants: 9 }, NOW).state, 'pack_expiring');
  assert.equal(assess(paid(), { isCompany: true, activeJobs: 0, pendingApplicants: 9 }, NOW).state, 'applicants_waiting');
  assert.equal(assess(paid(), { isCompany: true, activeJobs: 0, pendingApplicants: 0 }, NOW).state, 'no_job');
  assert.equal(assess(paid({ lastLoginAt: d(-12) }), { isCompany: true, activeJobs: 1, pendingApplicants: 0 }, NOW).state, 'idle');
  assert.equal(assess(paid({ lastLoginAt: d(-12) }), { isCompany: false }, NOW).state, 'idle');
});

test('nudges: one per 7 days, never for ok customers', () => {
  const a = assess(paid(), { isCompany: true, activeJobs: 0 }, NOW);
  assert.equal(nudgeDue(a, null, NOW), true);
  assert.equal(nudgeDue(a, d(-3), NOW), false);
  assert.equal(nudgeDue(a, d(-8), NOW), true);
  assert.equal(nudgeDue(assess(paid(), { isCompany: true, activeJobs: 1 }, NOW), null, NOW), false);
});

test('cron: off by default; when on it nudges due customers once and sends one list to the admin', async () => {
  assert.deepEqual(await runSubscriberAgent({ env: {} }), { skipped: true });
  const nudges = []; const reports = [];
  const a = { ...paid(), _id: 1, save: async function () {} }; // no live job: nudge due
  const b = { ...paid({ successNudgeAt: d(-2) }), _id: 2, save: async function () {} }; // nudged 2 days ago: listed, not nudged
  const c = { ...paid(), _id: 3, save: async function () {} }; // healthy
  const ctx = { 1: { isCompany: true, activeJobs: 0 }, 2: { isCompany: true, activeJobs: 0 }, 3: { isCompany: true, activeJobs: 2 } };
  const r = await runSubscriberAgent({ env: { SUBSCRIBER_AGENT_ENABLED: 'true' }, now: NOW, deps: {
    customers: async () => [a, b, c], context: async (u) => ctx[u._id], nudge: async (u, n) => nudges.push(u._id), report: async (t) => reports.push(t) } });
  assert.deepEqual(r, { flagged: 2, nudged: 1 });
  assert.deepEqual(nudges, [1]);
  assert.equal(reports.length, 1);
  assert.ok(a.successNudgeAt);
});
