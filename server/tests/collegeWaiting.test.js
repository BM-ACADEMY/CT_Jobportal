const test = require('node:test');
const assert = require('node:assert/strict');
const { FULL_MESSAGE, recordWaiting } = require('../utils/collegeWaiting');

test('the student message says what happens next and names the college', () => {
  const m = FULL_MESSAGE('ABC College');
  assert.ok(m.includes('ABC College') && /waiting list/.test(m) && /placement officer/.test(m));
  assert.ok(FULL_MESSAGE('').startsWith('Your college'));
});

test('a turned-away student is noted once per college, and tries are counted', async () => {
  const calls = [];
  const Waiting = { findOneAndUpdate: async (...a) => { calls.push(a); return {}; } };
  assert.equal(await recordWaiting(Waiting, { college: 'c1', user: 'u1', drive: 'd1' }), true);
  const [filter, update, opts] = calls[0];
  assert.deepEqual(filter, { college: 'c1', user: 'u1' });
  assert.equal(update.$inc.tries, 1);
  assert.equal(opts.upsert, true);
});

test('a failed note never breaks joining', async () => {
  const Waiting = { findOneAndUpdate: async () => { throw new Error('db down'); } };
  assert.equal(await recordWaiting(Waiting, { college: 'c1', user: 'u1' }), false);
  assert.equal(await recordWaiting(Waiting, { college: null, user: 'u1' }), false);
});
