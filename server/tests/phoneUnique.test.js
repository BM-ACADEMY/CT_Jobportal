const test = require('node:test');
const assert = require('node:assert');
const { phoneFilter, digitsOf } = require('../utils/phoneUnique');

const rx = (raw) => new RegExp(phoneFilter(raw).$or[0]['profile.phone'].$regex);

test('digitsOf keeps country code, returns empty for a bad number', () => {
  assert.strictEqual(digitsOf('+919876543210'), '919876543210');
  assert.strictEqual(digitsOf('9876543210'), '919876543210');
  assert.strictEqual(digitsOf('12'), '');
});

test('an Indian number matches every way it may have been saved', () => {
  const r = rx('+919876543210');
  for (const s of ['9876543210', '+919876543210', '919876543210', '09876543210', '+91 98765 43210', '+91-98765-43210']) {
    assert.ok(r.test(s), s);
  }
  assert.ok(!r.test('9876543211'));
  assert.ok(!r.test('98765432100'));
});

test('filter only counts verified accounts and also checks whatsappPhone', () => {
  const f = phoneFilter('9876543210');
  assert.strictEqual(f.isVerified, true);
  assert.deepStrictEqual(f.$or[1], { whatsappPhone: '919876543210' });
  assert.strictEqual(phoneFilter('abc'), null);
});
