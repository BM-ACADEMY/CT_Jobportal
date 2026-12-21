// One place that every AI agent runs through. It (1) skips an agent that is switched off or paused, (2) stops
// when this month's AI spend has reached the limit, (3) counts the AI calls and tokens each run uses, and
// (4) writes a run row for the Agents panel. Agents themselves do not change.
const { AsyncLocalStorage } = require('async_hooks');
const als = new AsyncLocalStorage();

const AGENTS = [
  { key: 'morning_brief', label: 'Morning brief', flagEnv: 'MORNING_BRIEF_ENABLED', schedule: 'Daily 09:15', description: 'Emails you the day’s numbers and what needs action.' },
  { key: 'verify', label: 'Company verification', flagEnv: 'PROOF_AGENT_ENABLED', schedule: 'When a company sends proof', description: 'Checks a company’s proof and suggests approve or reject. People decide.' },
  { key: 'govt', label: 'Government jobs', flagEnv: 'GOVT_AGENT_ENABLED', schedule: 'Daily 08:20', description: 'Sorts new recruitment notices and prepares draft jobs for admin.' },
  { key: 'activation', label: 'Company activation', flagEnv: 'ACTIVATION_AGENT_ENABLED', schedule: 'Daily 10:35', description: 'Prepares a private draft first job for companies that never posted.' },
  { key: 'autopilot', label: 'Autopilot', flagEnv: 'AUTOPILOT_AGENT_ENABLED', schedule: 'Daily 07:00 and 21:00', description: 'Checks new job posts, drafts college replies, sends Kamar a daily report.' },
  { key: 'daily_post', label: 'Daily job post', flagEnv: 'DAILY_POST_AGENT_ENABLED', schedule: 'Daily 07:30', description: 'Drafts one Instagram caption and one WhatsApp Channel update from new jobs, and the government jobs digest.' },
  { key: 'sales', label: 'Sales agent', flagEnv: 'SALES_AGENT_ENABLED', schedule: 'Daily 11:30', description: 'Mails free users who hit a limit and shows them the plan that fixes it. Counts what they pay afterwards.' },
  { key: 'outreach', label: 'Outreach agent', flagEnv: 'OUTREACH_AGENT_ENABLED', schedule: 'Daily 12:30', description: 'Mails business hiring contacts that admin added from public listings: two mails, free job post and free demo, then stops.' },
  { key: 'subscriber', label: 'Subscriber success', flagEnv: 'SUBSCRIBER_AGENT_ENABLED', schedule: 'Daily 11:00', description: 'Nudges paying customers who are not using what they bought.' },
];
const keys = () => AGENTS.map((a) => a.key);

const DEFAULT_BUDGET_INR = 1000;
const DEFAULT_COST_PER_1K_TOKENS_INR = 0.3; // an estimate; set AGENT_COST_PER_1K_TOKENS_INR to your model's real price

const costPer1k = (env = process.env) => {
  const v = parseFloat(env.AGENT_COST_PER_1K_TOKENS_INR);
  return Number.isFinite(v) && v >= 0 ? v : DEFAULT_COST_PER_1K_TOKENS_INR;
};
const tokensToInr = (tokens, env = process.env) => Math.round((tokens / 1000) * costPer1k(env) * 10000) / 10000;
const monthStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 5.5 * 3600 * 1000); // IST month

const realStore = () => {
  const Settings = require('../models/Settings');
  const AgentRun = require('../models/AgentRun');
  return {
    getControl: async () => {
      const s = await Settings.findOne({ key: 'global' }).lean();
      return { paused: (s && s.agentsPaused) || [], budgetInr: s && s.agentMonthlyBudgetInr != null ? s.agentMonthlyBudgetInr : null };
    },
    spentThisMonth: async (now) => {
      const r = await AgentRun.aggregate([{ $match: { startedAt: { $gte: monthStart(now) } } }, { $group: { _id: null, c: { $sum: '$costInr' } } }]);
      return r[0] ? r[0].c : 0;
    },
    saveRun: (doc) => AgentRun.create(doc),
    alertSentThisMonth: async (now) => !!(await AgentRun.exists({ agent: 'budget_alert', startedAt: { $gte: monthStart(now) } })),
    notify: async (subject, text) => {
      const to = process.env.ADMIN_EMAIL;
      if (!to) return;
      await require('./sendEmail')({ email: to, subject, html: `<p>${text}</p>` });
    },
  };
};

const budgetOf = (control, env = process.env) => {
  if (control && control.budgetInr != null) return control.budgetInr;
  const v = parseFloat(env.AGENT_MONTHLY_BUDGET_INR);
  return Number.isFinite(v) && v >= 0 ? v : DEFAULT_BUDGET_INR;
};

// Called by aiHelper.chatCompletion before each AI call. Outside an agent run this does nothing.
const beforeAiCall = () => {
  const ctx = als.getStore();
  if (ctx && ctx.remainingInr <= 0) throw Object.assign(new Error('Agent AI budget reached for this month'), { code: 'AGENT_BUDGET' });
};
// Called by aiHelper.chatCompletion after each AI call.
const recordAiUse = (tokens) => {
  const ctx = als.getStore();
  if (!ctx) return;
  const t = Number(tokens) || 0;
  ctx.calls += 1; ctx.tokens += t; ctx.remainingInr -= tokensToInr(t, ctx.env);
};

const ALERT_AT = 0.8; // warn once a month when AI spend passes 80% of the limit

// After a run: if this month's spend crossed 80% of the limit and no warning went out yet, log one row and tell the admin once.
const maybeAlert = async (st, { spent, cost, budget, now }) => {
  try {
    if (!(budget > 0) || spent + cost < budget * ALERT_AT) return false;
    if (st.alertSentThisMonth && await st.alertSentThisMonth(now)) return false;
    const used = Math.round((spent + cost) * 100) / 100;
    const text = `AI agents have used about ₹${used} of the ₹${budget} monthly limit (80% reached). At 100% the agents stop using AI.`;
    await st.saveRun({ agent: 'budget_alert', status: 'alert', startedAt: now, summary: text });
    if (st.notify) await st.notify('Velaivaaipu agents: 80% of the monthly AI limit used', text);
    return true;
  } catch (e) { console.error('[Agents] budget alert failed:', e.message); return false; }
};

const summarize = (r) => {
  if (r == null) return '';
  try { return (typeof r === 'string' ? r : JSON.stringify(r)).slice(0, 300); } catch { return ''; }
};

const guard = async (key, fn, { env = process.env, store, now = new Date() } = {}) => {
  const def = AGENTS.find((a) => a.key === key);
  if (!def) throw new Error(`Unknown agent ${key}`);
  if (String(env[def.flagEnv] || '') !== 'true') return { skipped: 'off' };
  const st = store || realStore();
  const started = Date.now();
  let control;
  let spent;
  try { control = await st.getControl(); spent = await st.spentThisMonth(now); } catch (e) { console.error(`[Agent ${key}] could not read controls, not running:`, e.message); return { skipped: 'controls_unavailable' }; }
  const record = (extra) => st.saveRun({ agent: key, startedAt: new Date(started), durationMs: Date.now() - started, ...extra }).catch((e) => console.error(`[Agent ${key}] could not save run:`, e.message));
  if (control.paused.includes(key)) { await record({ status: 'paused', summary: 'Paused by admin' }); return { skipped: 'paused' }; }
  const budget = budgetOf(control, env);
  if (spent >= budget) { await record({ status: 'budget', summary: `Monthly AI limit ₹${budget} reached` }); return { skipped: 'budget' }; }

  const ctx = { calls: 0, tokens: 0, remainingInr: budget - spent, env };
  try {
    const result = await als.run(ctx, () => fn());
    const cost = tokensToInr(ctx.tokens, env);
    await record({ status: 'ok', aiCalls: ctx.calls, tokens: ctx.tokens, costInr: cost, summary: summarize(result) });
    await maybeAlert(st, { spent, cost, budget, now });
    return result;
  } catch (e) {
    console.error(`[Agent ${key}] failed:`, e.message);
    await record({ status: 'error', aiCalls: ctx.calls, tokens: ctx.tokens, costInr: tokensToInr(ctx.tokens, env), error: String(e.message).slice(0, 300) });
    return { error: e.message };
  }
};

module.exports = { maybeAlert, ALERT_AT, AGENTS, keys, guard, beforeAiCall, recordAiUse, tokensToInr, budgetOf, monthStart, DEFAULT_BUDGET_INR, realStore };
