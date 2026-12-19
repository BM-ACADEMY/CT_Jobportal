const test = require('node:test');
const assert = require('node:assert/strict');
const a = require('../utils/autopilot');
const p = require('../utils/dailyPost');
const { runDailyReport } = require('../cron/autopilot');

const good = { title: 'Sales Executive', description: 'Meet customers in Puducherry, explain our products and close orders. Freshers welcome, training given.', salary: { min: 180000 } };
test('clean job from a verified company is approved', () => assert.equal(a.reviewJob({ job: good, company: { is_verified: true } }).decision, 'approve'));
test('doubtful jobs are flagged with reasons', () => {
  assert.ok(a.reviewJob({ job: good, company: { is_verified: false } }).reasons.includes('company_not_verified'));
  assert.ok(a.reviewJob({ job: { ...good, description: 'Pay Rs 500 registration fee to join. ' + good.description }, company: { is_verified: true } }).reasons.includes('asks_for_money'));
  assert.ok(a.reviewJob({ job: good, company: { is_verified: true }, dupCount: 1 }).reasons.includes('duplicate_post'));
  assert.ok(a.reviewJob({ job: { ...good, description: 'short' }, company: { is_verified: true } }).reasons.includes('description_too_short'));
});
test('college enquiry gets a draft with demo slots and no price', () => {
  const r = a.buildEnquiryReply({ name: 'Ravi Kumar', message: 'We are a college and want a placement demo' }, { slots: ['2026-12-21 11:00 IST'] });
  assert.equal(r.needsKamar, false); assert.ok(r.body.includes('1. 2026-12-21 11:00 IST')); assert.ok(!/₹|Rs\s?\d/.test(r.body));
  assert.equal(a.buildEnquiryReply({ name: 'x', message: 'need a plumber' }).needsKamar, true);
});
test('demo slots skip Sundays', () => assert.ok(a.demoSlots({ now: new Date('2026-12-19T10:00:00Z'), count: 3 }).every((s) => new Date(s.slice(0, 10) + 'T00:00:00Z').getUTCDay() !== 0)));
test('daily report shows counts and the spend line', () => {
  const r = a.buildDailyReport({ checked: 5, approved: 4, flagged: 1, aiSpend: 12.3456, aiBudget: 1000, flaggedList: [{ title: 'T', reasons: ['duplicate_post'] }] });
  assert.match(r.text, /flagged for you: 1/); assert.match(r.text, /₹12.35 of ₹1000/);
});
test('report is skipped when the agent is off, sent when on', async () => {
  assert.deepEqual(await runDailyReport({ env: {} }), { skipped: true });
  let got; await runDailyReport({ env: { AUTOPILOT_AGENT_ENABLED: 'true' }, data: { checked: 1 }, notify: async (n) => { got = n; } });
  assert.deepEqual(got.roles, ['admin']);
});

const job = (o) => ({ title: 'Driver', status: 'active', location: 'Puducherry', salary: { min: 15000, max: 20000, unit: 'month' }, company: { _id: 'c1', name: 'ABC', is_verified: true }, _id: 'j1', ...o });
test('daily post picks only live, verified, unflagged, unique jobs', () => {
  const out = p.pickJobs([job(), job({ _id: 'j2' }), job({ title: 'Cook', status: 'closed' }), job({ title: 'Cook2', company: { _id: 'c2', name: 'X', is_verified: false } }), job({ title: 'Cook3', autopilot: { decision: 'flag' } })]);
  assert.equal(out.length, 1);
});
test('templates carry the salary unit and the no-fee line', () => {
  const j = job();
  assert.match(p.instagramCaption(j), /Rs 15,000 to 20,000 a month/);
  assert.match(p.channelText([j]), /Never pay anyone to get a job/); assert.match(p.channelText([j]), /https:\/\/velaivaaipu\.in\/job\//);
});
