const test = require('node:test');
const assert = require('node:assert/strict');
const o = require('../utils/outreach');
const { runOutreach } = require('../cron/outreach');
const ENV = { JWT_SECRET: 'x'.repeat(40), API_PUBLIC_URL: 'https://api.example.test', FRONTEND_URL: 'https://velaivaaipu.in' };
const T0 = new Date('2026-12-22T07:00:00Z'); const d = (n) => new Date(T0.getTime() + n * 86400000);

test('a public source link and a real address are required', () => {
  assert.equal(o.cleanProspect({ email: 'hr@acme.in' }).why, 'no_source_link');
  assert.equal(o.cleanProspect({ email: 'bad', sourceUrl: 'https://acme.in/careers' }).why, 'bad_email');
  assert.equal(o.cleanProspect({ email: 'noreply@acme.in', sourceUrl: 'https://acme.in/careers' }).why, 'no_reply_address');
  assert.equal(o.cleanProspect({ email: ' HR@Acme.in ', sourceUrl: 'https://acme.in/careers', company: 'Acme' }).row.email, 'hr@acme.in');
});
test('two mails only: day 0 and day 3, then stop; stopped people never get mail', () => {
  assert.equal(o.stepDue({ step: -1, stopped: '' }, T0), 0);
  const p = { step: 0, firstAt: T0, stopped: '' };
  assert.equal(o.stepDue(p, d(2)), -1); assert.equal(o.stepDue(p, d(3)), 1);
  assert.equal(o.stepDue({ ...p, step: 1 }, d(30)), -1);
  assert.equal(o.stepDue({ ...p, stopped: 'unsubscribed' }, d(30)), -1);
});
test('mail has unsubscribe, postal address, no price; token cannot be forged', () => {
  const m = o.buildMail(0, { _id: 'abc123', company: 'Acme', contactName: 'Ravi K' }, ENV);
  assert.ok(m.html.includes('Unsubscribe') && m.html.includes('Puducherry') && !/₹|Rs\.?\s?\d/.test(m.html));
  assert.ok(o.verify('abc123', o.sign('abc123', ENV), ENV)); assert.ok(!o.verify('abc124', o.sign('abc123', ENV), ENV)); assert.ok(!o.verify('abc123', '', ENV));
});
test('agent is off by default and never sends without an unsubscribe link', async () => {
  assert.deepEqual(await runOutreach({ env: {} }), { skipped: true });
  assert.deepEqual(await runOutreach({ env: { OUTREACH_AGENT_ENABLED: 'true' } }), { skipped: 'no_unsubscribe_link' });
});
test('free trial: one per college, bounded, ends by itself', async () => {
  const { startTrial } = require('../controllers/autopilotController');
  const College = require('../models/College'); const orig = College.findById; const out = {};
  const res = () => ({ status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } });
  College.findById = () => ({ populate: async () => ({ trialUsedAt: new Date(), name: 'X' }) });
  await startTrial({ params: { id: '1' }, body: {} }, res()); assert.equal(out.code, 409);
  let saved = false; const c = { name: 'X', tpoUser: null, trialUsedAt: null, extraUntil: null, save: async () => { saved = true; } };
  College.findById = () => ({ populate: async () => c });
  await startTrial({ params: { id: '1' }, body: { students: 99999, days: 999 } }, res());
  College.findById = orig;
  assert.ok(saved); assert.equal(c.extraStudents, 500); assert.ok(c.extraUntil - Date.now() <= 30 * 86400000 + 1000); assert.ok(c.trialUsedAt);
});
test('Afra OS intake: needs the key, off when unset, same source-link rule', async () => {
  assert.equal(o.keyOk('x', {}), false); assert.equal(o.keyOk('short', { OUTREACH_INTAKE_KEY: 'short' }), false);
  const K = 'k'.repeat(30); assert.equal(o.keyOk(K, { OUTREACH_INTAKE_KEY: K }), true); assert.equal(o.keyOk('j'.repeat(30), { OUTREACH_INTAKE_KEY: K }), false);
  const made = []; const M = { create: async (r) => { made.push(r); } };
  const r = await o.importMany([{ email: 'hr@a.in', sourceUrl: 'https://a.in/jobs' }, { email: 'x@b.in' }], 'afra-os', M);
  assert.equal(r.added, 1); assert.equal(r.skipped[0].why, 'no_source_link'); assert.equal(made[0].addedBy, 'afra-os');
});
test('VV-5: only AllianceOS-approved contacts can be mailed; the cron asks for them and nothing else', async () => {
  assert.equal(o.approvalOf({ via: 'allianceos', batchId: 'batch-2026-12-24' }), 'batch-2026-12-24');
  assert.equal(o.approvalOf({ batchId: 'b-1234' }), null); assert.equal(o.approvalOf({ via: 'admin', batchId: 'b-1234' }), null);
  assert.equal(o.approvalOf({ via: 'allianceos', batchId: 'x' }), null); assert.equal(o.approvalOf(null), null);
  const made = []; const M = { create: async (r) => { made.push(r); } };
  await o.importMany([{ email: 'a@a.in', sourceUrl: 'https://a.in/j' }], 'admin', M);
  await o.importMany([{ email: 'b@b.in', sourceUrl: 'https://b.in/j' }], 'afra-os', M, 'batch-1234');
  assert.equal(made[0].approvedBy, undefined, 'a hand-added contact is not approved'); assert.equal(made[1].approvedBy, 'allianceos'); assert.equal(made[1].batchId, 'batch-1234');
  const src = require('fs').readFileSync(require.resolve('../cron/outreach.js'), 'utf8');
  assert.match(src, /find\(\{ stopped: '', approvedBy: 'allianceos' \}\)/);
});
