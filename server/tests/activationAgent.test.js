const test = require('node:test');
const assert = require('node:assert/strict');
const { parseJobDraft, eligible, buildMessages } = require('../utils/activationAgent');
const { runActivationAgent } = require('../cron/activationAgent');
const NOW = new Date('2026-12-10T00:00:00Z');
const day = (n) => new Date(NOW.getTime() - n * 86400000);
const GOOD = '{"title":"Sales Executive","description":"Meet walk-in customers, explain our products and follow up on enquiries. Good Tamil and English needed. Freshers can apply.","location":"Puducherry"}';

test('eligible: 2 to 14 days old, has a website, no earlier draft, no job at all', () => {
  const c = { createdAt: day(5), website: 'https://acme.in' };
  assert.equal(eligible(c, 0, NOW), true);
  assert.equal(eligible({ ...c, createdAt: day(1) }, 0, NOW), false);
  assert.equal(eligible({ ...c, createdAt: day(30) }, 0, NOW), false);
  assert.equal(eligible({ ...c, website: '' }, 0, NOW), false);
  assert.equal(eligible({ ...c, activationDraftAt: day(1) }, 0, NOW), false);
  assert.equal(eligible(c, 1, NOW), false);
});

test('draft: kept only when it looks like a real job and has no links, emails or phone numbers', () => {
  assert.equal(parseJobDraft(GOOD).title, 'Sales Executive');
  assert.equal(parseJobDraft('{"title":""}'), null);
  assert.equal(parseJobDraft('nonsense'), null);
  assert.equal(parseJobDraft(GOOD.replace('Freshers can apply.', 'Call 9876543210 now to apply today.')), null);
  assert.equal(parseJobDraft(GOOD.replace('Freshers can apply.', 'Visit https://x.com now.')), null);
  assert.match(buildMessages({ name: 'Acme' }, 'x')[0].content, /untrusted/);
});

test('cron: off by default, and does nothing without AI', async () => {
  assert.deepEqual(await runActivationAgent({ env: {} }), { skipped: true });
  const r = await runActivationAgent({ env: { ACTIVATION_AGENT_ENABLED: 'true' }, deps: { ai: null } });
  assert.equal(r.skipped, true);
});

test('cron: makes one private draft, marks the company, tells the owner; skips sites that fail', async () => {
  const saved = []; const told = [];
  const mk = (id, site) => ({ _id: id, name: 'Acme', createdAt: day(5), website: site, save: async function () { this.saved = true; } });
  const a = mk(1, 'https://acme.in'); const b = mk(2, 'https://down.in');
  const deps = {
    ai: async () => GOOD, companies: async () => [a, b], owner: async (c) => ({ _id: `u${c._id}` }), jobCount: async () => 0,
    fetchPage: async (u) => (u.includes('down') ? { error: 'down' } : { html: '<p>Acme sells furniture in Puducherry</p>' }),
    saveJob: async (c, o, x) => { saved.push(x.title); return { _id: `j${c._id}` }; }, notify: async (o, j) => told.push(j._id),
  };
  const r = await runActivationAgent({ env: { ACTIVATION_AGENT_ENABLED: 'true' }, now: NOW, deps });
  assert.deepEqual(r, { drafted: 1 });
  assert.deepEqual(saved, ['Sales Executive']);
  assert.deepEqual(told, ['j1']);
  assert.ok(a.activationDraftAt && b.activationDraftAt, 'both companies are marked so they are tried only once');
});
