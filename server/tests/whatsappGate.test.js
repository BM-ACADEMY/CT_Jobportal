const test = require('node:test');
const assert = require('node:assert/strict');
const { canMessage } = require('../utils/whatsappGate');
const fake = (hit = {}) => ({
  Inbound: { exists: async (q) => (hit.inbound && q.phone === hit.inbound ? { _id: 1 } : null) },
  User: { exists: async (q) => (hit.user && q['whatsapp.number'].test(hit.user) ? { _id: 1 } : null) },
  CollegeStudent: { exists: async (q) => (hit.student && q.whatsappNumber.test(hit.student) ? { _id: 1 } : null) },
});

test('VV-3: a number that never messaged and never opted in is blocked', async () => {
  const r = await canMessage('919876543210', { models: fake(), template: 'job_application_status_update' });
  assert.deepEqual(r, { allowed: false, why: 'not_messaged_first' });
});
test('VV-3: messaged first, user opt-in and student consent are allowed', async () => {
  assert.equal((await canMessage('919876543210', { models: fake({ inbound: '9876543210' }) })).why, 'messaged_first');
  assert.equal((await canMessage('9876543210', { models: fake({ user: '9876543210' }) })).why, 'opted_in');
  assert.equal((await canMessage('+91 98765 43210', { models: fake({ student: '9876543210' }) })).why, 'opted_in');
});
test('VV-3: the login code template the person asked for is allowed', async () => {
  assert.equal((await canMessage('9876543210', { models: fake(), template: 'velaivaaipu_login_otp' })).allowed, true);
  assert.equal((await canMessage('9876543210', { models: fake(), template: 'other', env: {} })).allowed, false);
});
test('VV-3: bad number or a broken check blocks (fails closed)', async () => {
  assert.equal((await canMessage('123', { models: fake() })).why, 'no_phone');
  const boom = { Inbound: { exists: async () => { throw new Error('db down'); } }, User: {}, CollegeStudent: {} };
  assert.deepEqual(await canMessage('9876543210', { models: boom }), { allowed: false, why: 'check_failed' });
});
test('VV-3: both senders refuse before sending', async () => {
  const wa = require('../utils/whatsapp'); const n = require('../utils/notifications');
  const gate = require('../utils/whatsappGate'); const orig = gate.canMessage;
  gate.canMessage = async () => ({ allowed: false, why: 'not_messaged_first' });
  try {
    assert.deepEqual(await wa.sendWhatsAppTemplate({ to: '9876543210', template: 'x' }), { skipped: true, reason: 'not_messaged_first' });
    assert.deepEqual(await n.sendWhatsAppMessage({ to: '9876543210', template: 'x' }), { skipped: true, reason: 'not_messaged_first' });
  } finally { gate.canMessage = orig; }
});
