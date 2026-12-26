const test = require('node:test');
const assert = require('node:assert/strict');
const fp = require('../utils/fairPipeline');

test('there are 9 working stages plus Lost, in order', () => {
  assert.equal(fp.STAGES.length, 10);
  assert.equal(fp.STAGES[0].key, 'lead');
  assert.equal(fp.STAGES[9].key, 'lost');
});

test('a new organiser needs a real name; unknown stage, type and package are refused', () => {
  assert.ok(fp.cleanInput({ name: ' ' }, { creating: true }).error);
  assert.ok(fp.cleanInput({ stage: 'won' }).error);
  assert.ok(fp.cleanInput({ type: 'alien' }).error);
  assert.ok(fp.cleanInput({ packageName: 'gold' }).error);
  assert.equal(fp.cleanInput({ name: '  District   Employment Office ' }, { creating: true }).data.name, 'District Employment Office');
});

test('contact details are checked, dates parsed, text trimmed and cut', () => {
  assert.ok(fp.cleanInput({ phone: 'call me' }).error);
  assert.equal(fp.cleanInput({ phone: '+91 98765 43210' }).data.phone, '+91 98765 43210');
  assert.ok(fp.cleanInput({ email: 'nope' }).error);
  assert.equal(fp.cleanInput({ email: ' A@B.com ' }).data.email, 'a@b.com');
  assert.ok(fp.cleanInput({ nextActionDate: 'not a date' }).error);
  assert.equal(fp.cleanInput({ nextActionDate: '' }).data.nextActionDate, null);
  assert.equal(fp.cleanInput({ nextAction: 'x'.repeat(500) }).data.nextAction.length, 200);
  assert.deepEqual(fp.cleanInput({ stage: { $ne: 1 } }), { error: 'Choose a stage from the list.' });
});

test('a price can never be stored: there is no price field in the cleaned data', () => {
  const d = fp.cleanInput({ name: 'ABC', price: 5000, amount: 10, packageName: 'stalls' }, { creating: true }).data;
  assert.ok(!('price' in d) && !('amount' in d));
  assert.equal(d.packageName, 'stalls');
});

test('overdue: date before today in India time, not for lost or renew, not without a date', () => {
  const now = new Date('2026-12-11T10:00:00Z');
  assert.equal(fp.isOverdue({ stage: 'interested', nextActionDate: '2026-12-10T10:00:00Z' }, now), true);
  assert.equal(fp.isOverdue({ stage: 'interested', nextActionDate: '2026-12-11T01:00:00Z' }, now), false);
  assert.equal(fp.isOverdue({ stage: 'lost', nextActionDate: '2026-12-01T00:00:00Z' }, now), false);
  assert.equal(fp.isOverdue({ stage: 'interested' }, now), false);
});

test('summary counts each stage and the overdue ones', () => {
  const now = new Date('2026-12-11T10:00:00Z');
  const s = fp.summarise([
    { stage: 'lead' }, { stage: 'lead' }, { stage: 'interested', nextActionDate: '2026-12-09T00:00:00Z' }, { stage: 'ghost' },
  ], now);
  assert.equal(s.counts.lead, 2);
  assert.equal(s.counts.interested, 1);
  assert.equal(s.overdue, 1);
  assert.equal(s.total, 4);
});
