const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../utils/agentGuard');

const makeStore = ({ paused = [], budgetInr = null, spent = 0 } = {}) => {
  const runs = [];
  return { runs, getControl: async () => ({ paused, budgetInr }), spentThisMonth: async () => spent, saveRun: async (d) => { runs.push(d); } };
};
const on = { GOVT_AGENT_ENABLED: 'true' };

test('does nothing and logs nothing when the agent is switched off', async () => {
  const st = makeStore(); let ran = false;
  const r = await g.guard('govt', async () => { ran = true; }, { env: {}, store: st });
  assert.deepEqual(r, { skipped: 'off' }); assert.equal(ran, false); assert.equal(st.runs.length, 0);
});

test('paused agent is skipped and the skip is logged', async () => {
  const st = makeStore({ paused: ['govt'] }); let ran = false;
  const r = await g.guard('govt', async () => { ran = true; }, { env: on, store: st });
  assert.deepEqual(r, { skipped: 'paused' }); assert.equal(ran, false); assert.equal(st.runs[0].status, 'paused');
});

test('stops when the monthly limit is already used', async () => {
  const st = makeStore({ spent: 1000 }); let ran = false;
  const r = await g.guard('govt', async () => { ran = true; }, { env: on, store: st });
  assert.deepEqual(r, { skipped: 'budget' }); assert.equal(ran, false); assert.equal(st.runs[0].status, 'budget');
});

test('custom limit from the panel beats the environment default', async () => {
  assert.equal(g.budgetOf({ budgetInr: 250 }, { AGENT_MONTHLY_BUDGET_INR: '900' }), 250);
  assert.equal(g.budgetOf({ budgetInr: null }, { AGENT_MONTHLY_BUDGET_INR: '900' }), 900);
  assert.equal(g.budgetOf({ budgetInr: null }, {}), 1000);
});

test('counts AI calls and cost for the run, and logs it', async () => {
  const st = makeStore();
  await g.guard('govt', async () => { g.beforeAiCall(); g.recordAiUse(2000); g.beforeAiCall(); g.recordAiUse(1000); return { drafted: 2 }; }, { env: { ...on, AGENT_COST_PER_1K_TOKENS_INR: '0.5' }, store: st });
  const run = st.runs[0];
  assert.equal(run.status, 'ok'); assert.equal(run.aiCalls, 2); assert.equal(run.tokens, 3000); assert.equal(run.costInr, 1.5);
  assert.match(run.summary, /drafted/);
});

test('AI calls stop mid-run once the remaining limit is used', async () => {
  const st = makeStore({ spent: 999.9 }); let blocked = false;
  await g.guard('govt', async () => {
    g.beforeAiCall(); g.recordAiUse(1000);          // 0.3 rupees > 0.1 left
    try { g.beforeAiCall(); } catch (e) { blocked = e.code === 'AGENT_BUDGET'; }
  }, { env: on, store: st });
  assert.equal(blocked, true);
});

test('AI helper hooks do nothing outside an agent run', () => {
  assert.doesNotThrow(() => { g.beforeAiCall(); g.recordAiUse(5000); });
});

test('an error inside an agent is logged, not thrown', async () => {
  const st = makeStore();
  const r = await g.guard('govt', async () => { throw new Error('boom'); }, { env: on, store: st });
  assert.equal(r.error, 'boom'); assert.equal(st.runs[0].status, 'error'); assert.equal(st.runs[0].error, 'boom');
});

test('every registered agent has a flag and a unique key', () => {
  assert.equal(new Set(g.keys()).size, g.AGENTS.length);
  for (const a of g.AGENTS) assert.match(a.flagEnv, /_ENABLED$/);
});

test('80% warning goes out once a month, with a log row and one mail', async () => {
  const st = makeStore({ spent: 790 }); let alerted = false; const mails = [];
  st.alertSentThisMonth = async () => alerted; st.notify = async (s) => { mails.push(s); };
  const saveRun = st.saveRun; st.saveRun = async (d) => { if (d.agent === 'budget_alert') alerted = true; return saveRun(d); };
  await g.guard('govt', async () => { g.beforeAiCall(); g.recordAiUse(100000); }, { env: { ...on, AGENT_COST_PER_1K_TOKENS_INR: '0.3' }, store: st });
  await g.guard('govt', async () => { g.beforeAiCall(); g.recordAiUse(1000); }, { env: on, store: st });
  assert.equal(mails.length, 1); assert.equal(st.runs.filter((r) => r.agent === 'budget_alert').length, 1);
});

test('no warning below 80%', async () => {
  const st = makeStore({ spent: 100 }); const mails = []; st.notify = async (s) => { mails.push(s); };
  await g.guard('govt', async () => { g.beforeAiCall(); g.recordAiUse(1000); }, { env: on, store: st });
  assert.equal(mails.length, 0);
});

test('VV-4: a failed run alerts admins in the app and by mail, once per agent per day', async () => {
  const sent = []; const st = makeStore();
  let alertedToday = false;
  st.failureAlertToday = async () => alertedToday; st.notifyInApp = async (t) => { sent.push(['app', t]); }; st.notify = async (s) => { sent.push(['mail', s]); };
  const orig = st.saveRun; st.saveRun = async (d) => { if (d.agent === 'failure_alert') alertedToday = true; return orig(d); };
  const r1 = await g.guard('govt', async () => { throw new Error('boom'); }, { env: on, store: st });
  assert.equal(r1.error, 'boom'); assert.deepEqual(sent.map((x) => x[0]), ['app', 'mail']);
  await g.guard('govt', async () => { throw new Error('boom again'); }, { env: on, store: st });
  assert.equal(sent.length, 2, 'second failure the same day sends nothing new');
  assert.equal(st.runs.filter((x) => x.agent === 'failure_alert').length, 1);
});
test('VV-4: hitting the AI limit alerts; an alert problem never breaks the run result', async () => {
  const sent = []; const st = makeStore({ spent: 1000 });
  st.failureAlertToday = async () => false; st.notifyInApp = async () => { throw new Error('app down'); }; st.notify = async (s) => { sent.push(s); };
  const r = await g.guard('govt', async () => {}, { env: on, store: st });
  assert.deepEqual(r, { skipped: 'budget' }); assert.equal(sent.length, 1);
});
test('VV-4: alert mail only from a velaivaaipu.in address', () => {
  assert.match(g.alertFrom({}), /hello@velaivaaipu\.in/);
  assert.match(g.alertFrom({ ALERT_FROM: '"X" <ops@velaivaaipu.in>' }), /ops@velaivaaipu\.in/);
  assert.match(g.alertFrom({ ALERT_FROM: '"X" <ops@gmail.com>' }), /hello@velaivaaipu\.in/);
  assert.match(g.alertFrom({ ALERT_FROM: 'x@velaivaaipu.in.evil.com' }), /hello@velaivaaipu\.in/);
});
