// Staging test of the monthly AI cap (Velaivaaipu agents 6). Runs on STAGING only, through Aakash.
//   node scripts/agentCapStagingTest.js                                   dry run: shows the database, limit and spend, changes nothing
//   node scripts/agentCapStagingTest.js --run --confirm-db=<db name>      runs the test, then restores
//   add --no-mail                                                         record the alert mails instead of sending them (local rehearsal)
//
// It uses the real limit (Admin > Agents, else AGENT_MONTHLY_BUDGET_INR, else Rs 1,000) and makes no AI call. It adds
// test spend rows (agent 'cap_test') to move this month's spend, and runs one agent through the real guard with a stand-in job:
//   1. 80% alert:   spend just under 80%, one run pushes it over  -> run ok, one 'budget_alert' row, mail to ADMIN_EMAIL
//   2. hard stop:   spend at the limit                            -> agent is skipped, its job never starts, 'budget' row
//   3. mid-run:     a little left, the job uses more than that   -> the next AI call is refused, run logged as error
//   4. restore:     every row this test wrote is deleted; spend and limit are checked back to what they were
// The agent's own switch and the limit setting are not changed (the switch is turned on only inside this process).
// Run it outside agent times (13:00 to 20:00 India time is free), so a real agent is not stopped by the test spend.
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const AgentRun = require('../models/AgentRun');
const Settings = require('../models/Settings');
const g = require('../utils/agentGuard');

const args = process.argv.slice(2);
const RUN = args.includes('--run');
const NO_MAIL = args.includes('--no-mail');
const confirmDb = (args.find((a) => a.startsWith('--confirm-db=')) || '').split('=')[1] || '';
const rs = (n) => `Rs ${Math.round(n * 100) / 100}`;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const dbName = mongoose.connection.db.databaseName;
  const now = () => new Date();
  const base = g.realStore();
  const control = await base.getControl();
  const budget = g.budgetOf(control);
  const spentBefore = await base.spentThisMonth(now());
  const alertAlready = await base.alertSentThisMonth(now());
  const agent = g.AGENTS.find((a) => !control.paused.includes(a.key));
  const settingsBefore = await Settings.findOne({ key: 'global' }).select('agentMonthlyBudgetInr agentsPaused').lean();

  console.log(`Database: ${dbName}   time: ${now().toISOString()}`);
  console.log(`Monthly AI limit: ${rs(budget)}${control.budgetInr != null ? ' (set in Admin > Agents)' : ' (default)'}   spent this month: ${rs(spentBefore)}`);
  console.log(`80% mail already sent this month: ${alertAlready ? 'yes' : 'no'}   test agent: ${agent ? agent.key : '(none, all paused)'}   mail: ${NO_MAIL ? 'recorded, not sent' : `sent to ADMIN_EMAIL (${process.env.ADMIN_EMAIL ? 'set' : 'NOT SET'})`}`);
  if (budget !== 1000) console.log(`NOTE  the rule is Rs 1,000 a month; this database uses ${rs(budget)}`);
  if (!RUN) { console.log('Dry run: nothing changed. Add --run --confirm-db=<database name> to test.'); return; }
  if (confirmDb !== dbName) throw new Error(`--confirm-db must be "${dbName}" (the database shown above). Nothing changed.`);
  if (!agent) throw new Error('Every agent is paused; nothing to test with.');
  if (spentBefore >= budget * 0.79) throw new Error(`Spend is already ${rs(spentBefore)}, at or above 79% of the limit; this test needs room below 80%. Nothing changed.`);

  // Everything written is tracked here and deleted in the finally block.
  const written = [];
  const mails = [];
  const store = {
    ...base,
    saveRun: async (d) => { const doc = await AgentRun.create(d); written.push(doc._id); return doc; },
    notify: async (subject, text) => { mails.push(subject); if (!NO_MAIL) await base.notify(subject, text); },
    notifyInApp: base.notifyInApp ? async (title, message) => { mails.push(`in-app: ${title}`); if (!NO_MAIL) await base.notifyInApp(title, message); } : undefined,
  };
  const seed = async (costInr) => { const doc = await AgentRun.create({ agent: 'cap_test', status: 'ok', costInr, summary: 'staging cap test spend, deleted after the test' }); written.push(doc._id); return doc._id; };
  const env = { ...process.env, [agent.flagEnv]: 'true' };
  const per1k = Number.isFinite(parseFloat(process.env.AGENT_COST_PER_1K_TOKENS_INR)) ? parseFloat(process.env.AGENT_COST_PER_1K_TOKENS_INR) : 0.3;
  const tokensFor = (inr) => Math.ceil((inr / per1k) * 1000);
  const testStart = now();

  try {
    // 1. 80% alert
    console.log('\n1. 80% alert');
    await seed(budget * 0.79 - spentBefore);
    const mailsAt1 = mails.length;
    const r1 = await g.guard(agent.key, async () => { g.beforeAiCall(); g.recordAiUse(tokensFor(budget * 0.02)); return { capTest: 'step 1' }; }, { env, store, now: now() });
    check('run finishes normally under the limit', !r1.error && !r1.skipped);
    const alertRow = await AgentRun.findOne({ agent: 'budget_alert', _id: { $in: written } }).lean();
    if (alertAlready) check('80% mail is not repeated in the same month (one was already sent before this test)', !alertRow && mails.length === mailsAt1);
    else {
      check('80% alert row written', !!alertRow, alertRow ? alertRow.summary : '');
      check('80% alert mail sent', mails.slice(mailsAt1).some((s) => /80%/.test(s)), mails.slice(mailsAt1).join(' | '));
    }

    // 2. hard stop before a run
    console.log('\n2. Hard stop at the limit');
    const spent2 = await base.spentThisMonth(now());
    const stopSeed = await seed(budget - spent2);
    let started = false;
    const r2 = await g.guard(agent.key, async () => { started = true; return { capTest: 'step 2' }; }, { env, store, now: now() });
    check('agent is skipped at the limit', r2.skipped === 'budget', JSON.stringify(r2));
    check('its job never started', started === false);
    const stopRow = await AgentRun.findOne({ agent: agent.key, status: 'budget', _id: { $in: written } }).lean();
    check('stop is in the run log', !!stopRow, stopRow ? stopRow.summary : '');

    // 3. hard stop in the middle of a run: Rs 0.50 left, the job's first call uses Rs 1
    console.log('\n3. Hard stop during a run');
    await AgentRun.deleteOne({ _id: stopSeed });
    const spent3 = await base.spentThisMonth(now());
    await seed(budget - 0.5 - spent3);
    let refused = false;
    await g.guard(agent.key, async () => {
      g.beforeAiCall(); g.recordAiUse(tokensFor(1));
      try { g.beforeAiCall(); } catch (e) { refused = e.code === 'AGENT_BUDGET'; throw e; }
    }, { env, store, now: now() });
    check('next AI call is refused once the limit is used', refused);
    const errRow = await AgentRun.findOne({ agent: agent.key, status: 'error', _id: { $in: written } }).lean();
    check('refused run is in the run log as an error', !!errRow, errRow ? errRow.error : '');
  } finally {
    // 4. restore
    console.log('\n4. Restore');
    const del = await AgentRun.deleteMany({ _id: { $in: written } });
    let notes = 0;
    if (!NO_MAIL && base.notifyInApp) {
      const Notification = require('../models/Notification');
      notes = (await Notification.deleteMany({ link: '/admin/agents', createdAt: { $gte: testStart } })).deletedCount;
    }
    const spentAfter = await base.spentThisMonth(now());
    const settingsAfter = await Settings.findOne({ key: 'global' }).select('agentMonthlyBudgetInr agentsPaused').lean();
    console.log(`deleted ${del.deletedCount} test row(s)${notes ? ` and ${notes} in-app alert(s)` : ''}`);
    check('spend is back to what it was', Math.abs(spentAfter - spentBefore) < 0.0001, `${rs(spentBefore)} -> ${rs(spentAfter)}`);
    check('limit and paused agents unchanged', JSON.stringify(settingsAfter) === JSON.stringify(settingsBefore));
    check('no test rows left', !(await AgentRun.exists({ _id: { $in: written } })));
    console.log(`Mails/alerts during the test: ${mails.length ? mails.join(' | ') : 'none'}`);
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${failed ? `FAILED: ${failed} of ${results.length} checks` : `ALL ${results.length} CHECKS PASSED`}`);
  if (failed) process.exitCode = 1;
})().catch((e) => { console.error(`STOPPED: ${e.message}`); process.exitCode = 1; }).finally(() => mongoose.disconnect());
