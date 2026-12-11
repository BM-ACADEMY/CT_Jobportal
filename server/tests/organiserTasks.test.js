const test = require('node:test');
const assert = require('node:assert/strict');
const { taskFor, organiserRows } = require('../utils/organiserTasks');
const { buildNeedsAction } = require('../utils/needsAction');

const now = new Date('2026-12-20T06:00:00Z');
const day = (n) => new Date(now.getTime() + n * 86400000);

test('overdue next action comes first', () => {
  const t = taskFor({ stage: 'interested', nextAction: 'Call about package', nextActionDate: day(-2), lastContactAt: day(-30) }, now);
  assert.equal(t.title, 'Follow up: Call about package');
});
test('after the fair, report not sent', () => {
  const o = { stage: 'after_fair', nextAction: 'x', nextActionDate: day(3), fair: { date: day(-3), outcome: {} } };
  assert.equal(taskFor(o, now).title, 'Send the post-fair report');
  o.fair.outcome.reportSentAt = day(-1);
  assert.equal(taskFor(o, now), null);
});
test('no next step, and silence of a week', () => {
  assert.equal(taskFor({ stage: 'lead' }, now).title, 'Set the next step');
  assert.equal(taskFor({ stage: 'interested', nextAction: 'x', nextActionDate: day(2), lastContactAt: day(-9) }, now).title, 'No contact for 9 days');
  assert.equal(taskFor({ stage: 'interested', nextAction: 'x', nextActionDate: day(2), lastContactAt: day(-3) }, now), null);
});
test('lost and renew never show', () => {
  assert.equal(taskFor({ stage: 'lost', nextActionDate: day(-5) }, now), null);
  assert.equal(taskFor({ stage: 'renew' }, now), null);
});
test('rows flow into the Needs-action list with age and no owner mix-up', () => {
  const rows = organiserRows([{ _id: 'o1', name: 'District Office', stage: 'first_contact', owner: 'Lokeshwari', nextAction: 'Visit', nextActionDate: day(-3) }], now);
  const { items } = buildNeedsAction({ organisers: rows }, [], now);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'District Office: Follow up: Visit');
  assert.equal(items[0].detail, 'Owner: Lokeshwari');
  assert.equal(items[0].link, '/admin/fair-organisers');
  assert.equal(items[0].level, 'overdue');
});
