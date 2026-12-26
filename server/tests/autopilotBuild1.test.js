// Autopilot build 1: agent key and flag (off by default), 80% alert to Kamar plus an admin-panel notice,
// rules-only at the AI limit, and Afra OS leads with no duplicate for an email that already exists.
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../utils/agentGuard');
const lead = require('../utils/afraOsLead');

const store = ({ spent = 0, budgetInr = null, alerted = false } = {}) => {
  const runs = []; const mails = []; const notices = [];
  return { runs, mails, notices,
    getControl: async () => ({ paused: [], budgetInr }), spentThisMonth: async () => spent,
    saveRun: async (d) => { runs.push(d); }, alertSentThisMonth: async () => alerted,
    notify: async (s, t) => { mails.push({ s, t }); }, notifyInApp: async (s, t) => { notices.push({ s, t }); } };
};
const ON = { AUTOPILOT_AGENT_ENABLED: 'true', GOVT_AGENT_ENABLED: 'true' };

test('autopilot is a registered agent with the AUTOPILOT_AGENT_ENABLED flag, and it is off by default', async () => {
  const a = g.AGENTS.find((x) => x.key === 'autopilot');
  assert.equal(a.flagEnv, 'AUTOPILOT_AGENT_ENABLED'); assert.equal(a.rulesAtCap, true);
  let ran = false;
  assert.deepEqual(await g.guard('autopilot', async () => { ran = true; }, { env: {}, store: store() }), { skipped: 'off' });
  assert.equal(ran, false);
  for (const x of g.AGENTS) assert.notEqual(process.env[x.flagEnv], 'true', `${x.flagEnv} must not be on in tests`);
});

test('80% alert: one mail (to Kamar) and one admin-panel notice, once a month', async () => {
  const st = store({ spent: 790 });
  await g.guard('govt', async () => { g.recordAiUse(40000); return {}; }, { env: { ...ON, AGENT_COST_PER_1K_TOKENS_INR: '0.3' }, store: st });
  assert.equal(st.mails.length, 1); assert.match(st.mails[0].s, /80%/);
  assert.equal(st.notices.length, 1); assert.match(st.notices[0].s, /80%/);
  assert.match(st.mails[0].t, /autopilot carries on with its rules only/);
  assert.ok(st.runs.some((r) => r.agent === 'budget_alert'));
  const again = store({ spent: 850, alerted: true });
  await g.guard('govt', async () => ({}), { env: ON, store: again });
  assert.equal(again.mails.length + again.notices.length, 0);
});

test('alerts go to AGENT_ALERT_EMAIL (Kamar), else ADMIN_EMAIL', () => {
  assert.equal(g.alertTo({ AGENT_ALERT_EMAIL: 'kamar@velaivaaipu.in', ADMIN_EMAIL: 'a@velaivaaipu.in' }), 'kamar@velaivaaipu.in');
  assert.equal(g.alertTo({ ADMIN_EMAIL: 'a@velaivaaipu.in' }), 'a@velaivaaipu.in');
});

test('at 100% autopilot carries on with rules only: it runs, and any AI call is refused', async () => {
  const st = store({ spent: 1000 });
  let ran = false; let refused = false;
  const r = await g.guard('autopilot', async () => { ran = true; try { g.beforeAiCall(); } catch (e) { refused = e.code === 'AGENT_BUDGET'; } return { checked: 3 }; }, { env: ON, store: st });
  assert.equal(ran, true); assert.equal(refused, true); assert.deepEqual(r, { checked: 3 });
  assert.equal(st.runs[0].status, 'ok'); assert.match(st.runs[0].summary, /^Rules only/);
  assert.equal(st.runs.filter((x) => x.agent === 'failure_alert').length, 0, 'running on rules is not a failure');
});

test('at 100% other agents still stop', async () => {
  const st = store({ spent: 1000 }); let ran = false;
  assert.deepEqual(await g.guard('govt', async () => { ran = true; }, { env: ON, store: st }), { skipped: 'budget' });
  assert.equal(ran, false);
});

// Afra OS
const ENV = { AFRA_OS_URL: 'https://os.example.test/leads', AFRA_OS_KEY: 'k'.repeat(30) };
const mem = () => { const rows = []; return { rows, seen: async (keys, st) => rows.some((r) => (st == null || r.st === st) && r.keys.some((k) => keys.includes(k))), mark: async (keys, st) => { rows.push({ keys, st }); } }; };
const fetchTo = (calls) => async (url, o) => { calls.push(JSON.parse(o.body)); return { ok: true, status: 200 }; };

test('Afra OS: every lead has brand Velaivaaipu, a source and a status, and one id per person', () => {
  const a = lead.buildBody({ source: 'autopilot', status: 'replied', email: 'TPO@College.in', externalId: 'contact:123' });
  assert.equal(a.brand, 'Velaivaaipu'); assert.equal(a.source, 'autopilot'); assert.equal(a.status, 'replied');
  assert.equal(a.externalId, 'velaivaaipu:tpo@college.in');
  assert.equal(lead.buildBody({ source: 'website', email: 'tpo@college.in' }).externalId, a.externalId, 'same person, same id from any source');
  assert.equal(lead.buildBody({ source: 'whatsapp-inbox', phone: '+91 98765 43210' }).externalId, 'velaivaaipu:9876543210');
});

test('Afra OS: no new lead when the email already exists (any status, any source); later statuses update once each', async () => {
  const calls = []; const st = mem(); const f = fetchTo(calls);
  assert.equal((await lead.logLead({ source: 'website', status: 'new', email: 'x@y.in' }, { env: ENV, fetchImpl: f, store: st })).ok, true);
  assert.equal((await lead.logLead({ source: 'autopilot', status: 'replied', email: 'x@y.in' }, { env: ENV, fetchImpl: f, store: st })).ok, true);
  assert.deepEqual(await lead.logLead({ source: 'outreach', status: 'new', email: 'X@Y.in' }, { env: ENV, fetchImpl: f, store: st }), { skipped: 'duplicate' });
  assert.deepEqual(await lead.logLead({ source: 'autopilot', status: 'replied', email: 'x@y.in' }, { env: ENV, fetchImpl: f, store: st }), { skipped: 'duplicate' });
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.externalId === 'velaivaaipu:x@y.in'));
});

test('Afra OS stays off without its address and key', async () => {
  assert.deepEqual(await lead.logLead({ source: 'autopilot', email: 'a@b.in' }, { env: {} }), { skipped: 'off' });
});

test('autopilot sends a replied lead to Afra OS when it mails a reply', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../cron/autopilot.js'), 'utf8');
  assert.match(src, /logLead\(\{ source: 'autopilot', status: 'replied'/);
});

test('no price or discount in the new alert text', async () => {
  const st = store({ spent: 790 });
  await g.guard('govt', async () => { g.recordAiUse(40000); return {}; }, { env: ON, store: st });
  assert.doesNotMatch(st.mails[0].s + st.notices[0].s, /price|discount|offer/i);
});
