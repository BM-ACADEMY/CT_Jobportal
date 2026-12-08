const test = require('node:test');
const assert = require('node:assert/strict');
const { buildBrief } = require('../utils/morningBrief');
const { runMorningBrief } = require('../cron/morningBrief');

test('brief: counts, money and the things to look at', () => {
  const b = buildBrief({ newSeekers: 12, newCompanies: 1, newJobs: 3, applications: 9, revenue: 1500, failedPayments: 1,
    companiesNoJob: 2, govtFailing: [{ name: 'JIPMER jobs' }], waiting: 4, overdue: 1, unassigned: 0, oldest: [{ title: 'Proof from Acme', ageDays: 3 }] });
  assert.match(b.subject, /12 seekers, 1 companies, ₹1,500, 4 to look at/);
  assert.match(b.html, /2 companies have<\/strong>|2 companies have/);
  assert.match(b.html, /JIPMER jobs/);
  assert.match(b.html, /Proof from Acme \(3 days\)/);
});

test('brief: a quiet day says nothing looks odd, and wording is escaped', () => {
  const b = buildBrief({ newSeekers: 1, oldest: [{ title: '<b>x</b>', ageDays: 1 }] });
  assert.match(b.html, /Nothing looks odd today/);
  assert.ok(!b.html.includes('<b>x</b>'));
  assert.match(b.html, /1 day\)/);
});

test('cron: off unless MORNING_BRIEF_ENABLED=true; sends once to admins when on', async () => {
  assert.deepEqual(await runMorningBrief({ env: {} }), { skipped: true });
  const calls = [];
  const r = await runMorningBrief({ env: { MORNING_BRIEF_ENABLED: 'true' }, data: { newSeekers: 2 }, notify: async (x) => calls.push(x) });
  assert.deepEqual(r, { sent: true });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].roles, ['admin']);
});
