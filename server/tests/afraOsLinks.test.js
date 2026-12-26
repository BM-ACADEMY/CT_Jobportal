const test = require('node:test');
const assert = require('node:assert/strict');
const lead = require('../utils/afraOsLead');
const ENV = { AFRA_OS_URL: 'https://os.example.test/leads', AFRA_OS_KEY: 'k'.repeat(30) };
const okFetch = (calls) => async (url, o) => { calls.push(JSON.parse(o.body)); return { ok: true, status: 200 }; };
const memStore = () => { const rows = []; return { rows, seen: async (keys, st) => rows.some((r) => (st == null || r.st === st) && r.keys.some((k) => keys.includes(k))), mark: async (keys, st) => { rows.push({ keys, st }); } }; };

test('VV-2: new sources and statuses are accepted, with brand Velaivaaipu', () => {
  for (const src of ['whatsapp-inbox', 'support-ticket', 'help-request', 'company-join', 'stall-booking', 'drive-registration', 'college-waiting', 'signup-company', 'signup-recruiter', 'signup-college']) {
    const b = lead.buildBody({ source: src, status: 'new', email: 'A@B.in' });
    assert.equal(b.brand, 'Velaivaaipu'); assert.equal(b.source, src); assert.equal(b.status, 'new'); assert.equal(b.email, 'a@b.in');
  }
});
test('VV-2: the same email or phone is sent once per status, but a new status goes through', async () => {
  const calls = []; const store = memStore(); const f = okFetch(calls);
  const base = { source: 'support-ticket', status: 'new', email: 'x@y.in', phone: '98765 43210' };
  assert.equal((await lead.logLead(base, { env: ENV, fetchImpl: f, store })).ok, true);
  assert.deepEqual(await lead.logLead({ ...base, source: 'help-request', email: '' }, { env: ENV, fetchImpl: f, store }), { skipped: 'duplicate' }, 'same phone, different source');
  assert.deepEqual(await lead.logLead({ ...base, phone: '' }, { env: ENV, fetchImpl: f, store }), { skipped: 'duplicate' }, 'same email');
  assert.equal((await lead.logLead({ ...base, status: 'converted' }, { env: ENV, fetchImpl: f, store })).ok, true);
  assert.equal(calls.length, 2);
});
test('VV-2: a failed send is not remembered, so it can be tried again', async () => {
  const store = memStore(); const bad = async () => ({ ok: false, status: 500 });
  await lead.logLead({ source: 'website', email: 'z@y.in' }, { env: ENV, fetchImpl: bad, store });
  assert.equal(store.rows.length, 0);
});
test('VV-2: candidates are counted, never logged; other roles are logged', async () => {
  const hooks = require('../utils/afraOsHooks'); const calls = []; const events = require('../utils/agentEvents');
  const seen = []; const origRec = events.record; events.record = (a, t, r) => seen.push([a, t, r]);
  const origFetch = globalThis.fetch; globalThis.fetch = okFetch(calls);
  const saved = { ...process.env }; Object.assign(process.env, ENV);
  try {
    hooks.forUser({ _id: '1', email: 'c@y.in', name: 'C', role: { name: 'jobseeker' } }, { source: 'website' });
    hooks.forUser({ _id: '2', email: 'co@y.in', name: 'Co', role: { name: 'company' }, profile: { phone: '9876543210' } }, { source: 'signup-company' });
    await new Promise((r) => setTimeout(r, 50));
  } finally { events.record = origRec; globalThis.fetch = origFetch; process.env = saved; }
  assert.deepEqual(seen.find((x) => x[1] === 'candidate_counted'), ['autopilot', 'candidate_counted', 'website']);
  assert.equal(calls.length, 1); assert.equal(calls[0].source, 'signup-company'); assert.equal(calls[0].externalId, 'velaivaaipu:co@y.in');
});
test('VV-2: a hook never throws, even with a broken lookup', () => {
  const hooks = require('../utils/afraOsHooks');
  assert.doesNotThrow(() => hooks.forCollege('nope'));
  assert.doesNotThrow(() => hooks.forUser(null, { source: 'website' }));
});
