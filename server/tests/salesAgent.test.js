const test = require('node:test');
const assert = require('node:assert/strict');
const s = require('../utils/salesAgent');
const { runSalesAgent } = require('../cron/salesAgent');
const { LABELS, sinceOf } = require('../utils/agentResults');

const T0 = new Date('2026-12-22T06:00:00Z'); const d = (n) => new Date(T0.getTime() + n * 86400000);

test('steps: day 0 now, day 3, day 7, then stop; stopped rows never mail', () => {
  assert.equal(s.stepDue(null, T0), 0);
  const n = { step: 0, firstAt: T0, stopped: '' };
  assert.equal(s.stepDue(n, d(2)), -1); assert.equal(s.stepDue(n, d(3)), 1);
  assert.equal(s.stepDue({ ...n, step: 1 }, d(6)), -1); assert.equal(s.stepDue({ ...n, step: 1 }, d(7)), 2);
  assert.equal(s.stepDue({ ...n, step: 2 }, d(30)), -1); assert.equal(s.stepDue({ ...n, stopped: 'bought' }, d(30)), -1);
});
test('only free users are targeted', () => {
  assert.equal(s.companyReason({ paid: true, active: 9, limit: 3, applicants: 50 }), null);
  assert.equal(s.companyReason({ paid: false, active: 3, limit: 3, applicants: 0 }).reason, 'job_limit');
  assert.equal(s.companyReason({ paid: false, active: 1, limit: 3, applicants: 6 }).reason, 'applicants_waiting');
  assert.equal(s.companyReason({ paid: false, active: 1, limit: 3, applicants: 2 }), null);
  assert.equal(s.companyReason({ paid: false, active: 5, limit: 0, applicants: 0 }), null, 'unlimited plan is never at a limit');
  assert.equal(s.collegeReason({ tier: 'campus_free', students: 80, capacity: 100 }).reason, 'college_full');
  assert.equal(s.collegeReason({ tier: 'campus_free', students: 79, capacity: 100 }), null);
  assert.equal(s.collegeReason({ tier: 'campus_lite', students: 99, capacity: 100 }), null);
});
test('mail names the limit, links to plans and never writes a price', () => {
  for (const r of s.REASONS) for (const step of [0, 1, 2]) {
    const m = s.buildMail(r, step, { applicants: 7, active: 3, students: 90, capacity: 100, name: 'Ravi K' });
    assert.ok(m.html.includes('/plans')); assert.ok(!/₹|Rs\.?\s?\d|\d,\d{3}/.test(m.html), `${r} ${step} has a price`);
  }
  assert.match(s.buildMail('college_full', 0, { students: 90, capacity: 100 }).html, /free demo/i);
});
test('paid plan detection needs a price and a future expiry', () => {
  assert.equal(s.hasPaidPlan({ subscription: { price: 999 }, subscriptionExpiry: d(5) }, T0), true);
  assert.equal(s.hasPaidPlan({ subscription: { price: 999 }, subscriptionExpiry: d(-1) }, T0), false);
  assert.equal(s.hasPaidPlan({ subscription: { price: 0 }, subscriptionExpiry: d(5) }, T0), false);
});
test('agent is off by default', async () => assert.deepEqual(await runSalesAgent({ env: {} }), { skipped: true }));
test('results labels and window', () => {
  assert.equal(LABELS.demo_booked, 'Demos booked');
  assert.equal(Math.round((T0 - sinceOf(30, T0)) / 86400000), 30); assert.equal(Math.round((T0 - sinceOf(9999, T0)) / 86400000), 365); assert.equal(Math.round((T0 - sinceOf('x', T0)) / 86400000), 30);
});
