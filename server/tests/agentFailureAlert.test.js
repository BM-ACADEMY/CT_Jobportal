// Agent failure alert: an agent that errors on two India-time days running mails the admins, once per agent per day.
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../utils/agentGuard');

const on = { GOVT_AGENT_ENABLED: 'true', SALES_AGENT_ENABLED: 'true' };
// A store that keeps run rows in memory and answers the alert questions from them, like the real one does from AgentRun.
const makeStore = (runs = []) => {
  const mails = [];
  const dayRange = (now, back) => { const t = g.istDayStart(now).getTime() - back * 86400000; return [t, t + 86400000]; };
  return {
    runs, mails,
    getControl: async () => ({ paused: [], budgetInr: null }),
    spentThisMonth: async () => 0,
    saveRun: async (d) => { runs.push(d); },
    erroredDayBefore: async (key, now) => { const [a, b] = dayRange(now, 1); return runs.some((r) => r.agent === key && r.status === 'error' && +new Date(r.startedAt) >= a && +new Date(r.startedAt) < b); },
    failureAlertSentToday: async (key, now) => { const [a] = dayRange(now, 0); return runs.some((r) => r.agent === 'failure_alert' && r.about === key && +new Date(r.startedAt) >= a); },
    mailAdmins: async (subject, html) => { mails.push({ subject, html }); return 1; },
  };
};
const boom = async () => { throw new Error('Test error: source page <timeout>'); };
const today = new Date('2026-12-26T06:00:00Z');          // 11:30 IST, 26 Dec
const yesterday = new Date('2026-12-25T03:00:00Z');      // 08:30 IST, 25 Dec

test('India day start is midnight IST', () => {
  assert.equal(g.istDayStart(new Date('2026-12-26T06:00:00Z')).toISOString(), '2026-12-25T18:30:00.000Z');
  assert.equal(g.istDayStart(new Date('2026-12-25T19:00:00Z')).toISOString(), '2026-12-25T18:30:00.000Z'); // 00:30 IST 26 Dec
});

test('a test error on the second day running sends the mail to admins', async () => {
  const st = makeStore([{ agent: 'govt', status: 'error', startedAt: yesterday, error: 'Earlier error' }]);
  const r = await g.guard('govt', boom, { env: on, store: st, now: today });
  assert.match(r.error, /Test error/);
  assert.equal(st.mails.length, 1);
  assert.equal(st.mails[0].subject, 'Velaivaaipu agents: Government jobs failed two days running');
  assert.match(st.mails[0].html, /Test error: source page &lt;timeout&gt;/); // the error is escaped
  const alert = st.runs.find((x) => x.agent === 'failure_alert' && x.about);
  assert.equal(alert.about, 'govt'); assert.equal(alert.status, 'alert');
});

test('a single error day sends nothing', async () => {
  const st = makeStore();
  await g.guard('govt', boom, { env: on, store: st, now: today });
  assert.equal(st.mails.length, 0);
  assert.equal(st.runs.filter((x) => x.agent === 'failure_alert' && x.about).length, 0); // no two-day alert (the first-failure alert may log its own row)
});

test('an error two days ago (not yesterday) sends nothing', async () => {
  const st = makeStore([{ agent: 'govt', status: 'error', startedAt: new Date('2026-12-24T03:00:00Z') }]);
  await g.guard('govt', boom, { env: on, store: st, now: today });
  assert.equal(st.mails.length, 0);
});

test('a second failure on the same day does not mail again', async () => {
  const st = makeStore([{ agent: 'govt', status: 'error', startedAt: yesterday }]);
  await g.guard('govt', boom, { env: on, store: st, now: today });
  await g.guard('govt', boom, { env: on, store: st, now: new Date('2026-12-26T15:30:00Z') }); // 21:00 IST same day
  assert.equal(st.mails.length, 1);
});

test('another agent failing yesterday does not count', async () => {
  const st = makeStore([{ agent: 'sales', status: 'error', startedAt: yesterday }]);
  await g.guard('govt', boom, { env: on, store: st, now: today });
  assert.equal(st.mails.length, 0);
});

test('a successful run never mails', async () => {
  const st = makeStore([{ agent: 'govt', status: 'error', startedAt: yesterday }]);
  await g.guard('govt', async () => ({ drafted: 1 }), { env: on, store: st, now: today });
  assert.equal(st.mails.length, 0);
});

test('a mail problem does not break the agent run', async () => {
  const st = makeStore([{ agent: 'govt', status: 'error', startedAt: yesterday }]);
  st.mailAdmins = async () => { throw new Error('SMTP down'); };
  const r = await g.guard('govt', boom, { env: on, store: st, now: today });
  assert.match(r.error, /Test error/);
});

test('alert text has no price or discount', async () => {
  const st = makeStore([{ agent: 'sales', status: 'error', startedAt: yesterday }]);
  await g.guard('sales', boom, { env: on, store: st, now: today });
  assert.doesNotMatch(st.mails[0].subject + st.mails[0].html, /₹|rs\.?\s*\d|price|discount|offer/i);
});
