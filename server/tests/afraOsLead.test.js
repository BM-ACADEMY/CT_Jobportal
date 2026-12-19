const test = require('node:test');
const assert = require('node:assert/strict');
const l = require('../utils/afraOsLead');
const env = { AFRA_OS_URL: 'https://example.test/leads', AFRA_OS_KEY: 'k' };

test('off without settings', async () => { assert.deepEqual(await l.logLead({ email: 'a@b.com' }, { env: {} }), { skipped: 'off' }); });
test('always carries brand, source and status; unknown values fall back', () => {
  const b = l.buildBody({ email: ' A@B.com ', source: 'weird', status: 'bad' });
  assert.equal(b.brand, 'Velaivaaipu'); assert.equal(b.source, 'website'); assert.equal(b.status, 'new'); assert.equal(b.email, 'a@b.com');
});
test('sends one request with the key in the header only', async () => {
  let seen; const f = async (u, o) => { seen = { u, o }; return { ok: true }; };
  const r = await l.logLead({ email: 'a@b.com', source: 'college-enquiry', status: 'demo_booked' }, { env, fetchImpl: f });
  assert.equal(r.ok, true); assert.equal(seen.o.headers.Authorization, 'Bearer k'); assert.ok(!seen.o.body.includes('"k"'));
  assert.equal(JSON.parse(seen.o.body).source, 'college-enquiry');
});
test('no contact is skipped; a network error never throws', async () => {
  assert.deepEqual(await l.logLead({ name: 'x' }, { env }), { skipped: 'no_contact' });
  const r = await l.logLead({ email: 'a@b.com' }, { env, fetchImpl: async () => { throw new Error('down'); } });
  assert.equal(r.ok, false);
});
