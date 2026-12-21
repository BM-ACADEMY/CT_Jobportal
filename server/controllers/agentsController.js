const Settings = require('../models/Settings');
const AgentRun = require('../models/AgentRun');
const { AGENTS, keys, budgetOf, monthStart } = require('../utils/agentGuard');

const control = async () => {
  const s = await Settings.findOne({ key: 'global' }).lean();
  return { paused: (s && s.agentsPaused) || [], budgetInr: s && s.agentMonthlyBudgetInr != null ? s.agentMonthlyBudgetInr : null };
};
const round = (n) => Math.round((n || 0) * 100) / 100;

// @route GET /api/admin/agents
const overview = async (req, res) => {
  try {
    const c = await control();
    const since = monthStart(new Date());
    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const [byAgent, last, recent] = await Promise.all([
      AgentRun.aggregate([{ $match: { startedAt: { $gte: since } } }, { $group: { _id: '$agent', runs: { $sum: 1 }, calls: { $sum: '$aiCalls' }, cost: { $sum: '$costInr' }, errors: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } } } }]),
      Promise.all(keys().map((k) => AgentRun.findOne({ agent: k }).sort({ startedAt: -1 }).lean())),
      AgentRun.find({ startedAt: { $gte: dayAgo } }).sort({ startedAt: -1 }).limit(30).lean(),
    ]);
    const stat = Object.fromEntries(byAgent.map((r) => [r._id, r]));
    const spent = byAgent.reduce((n, r) => n + r.cost, 0);
    const budget = budgetOf(c);
    res.json({
      budgetInr: budget,
      budgetIsCustom: c.budgetInr != null,
      spentInr: round(spent),
      costNote: 'Cost is an estimate from tokens used. Set AGENT_COST_PER_1K_TOKENS_INR to your AI model’s real price.',
      agents: AGENTS.map((a, i) => ({
        key: a.key, label: a.label, description: a.description, schedule: a.schedule,
        switchedOn: String(process.env[a.flagEnv] || '') === 'true',
        flagEnv: a.flagEnv,
        paused: c.paused.includes(a.key),
        runsThisMonth: stat[a.key]?.runs || 0,
        aiCallsThisMonth: stat[a.key]?.calls || 0,
        costThisMonthInr: round(stat[a.key]?.cost),
        errorsThisMonth: stat[a.key]?.errors || 0,
        lastRun: last[i] ? { at: last[i].startedAt, status: last[i].status, summary: last[i].summary, error: last[i].error } : null,
      })),
      recent: recent.map((r) => ({ agent: r.agent, at: r.startedAt, status: r.status, summary: r.summary, error: r.error, costInr: round(r.costInr) })),
    });
  } catch (e) {
    console.error('Agents overview error:', e.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route PUT /api/admin/agents/:key/paused  { paused: boolean }
const setPaused = async (req, res) => {
  try {
    const { key } = req.params;
    if (!keys().includes(key)) return res.status(404).json({ msg: 'Unknown agent' });
    const paused = req.body && req.body.paused === true;
    await Settings.findOneAndUpdate({ key: 'global' }, paused ? { $addToSet: { agentsPaused: key } } : { $pull: { agentsPaused: key } }, { upsert: true });
    res.json({ key, paused });
  } catch (e) {
    console.error('Agent pause error:', e.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route PUT /api/admin/agents/budget  { monthlyBudgetInr: number | null }
const setBudget = async (req, res) => {
  try {
    const raw = req.body && req.body.monthlyBudgetInr;
    const v = raw === null || raw === '' ? null : Number(raw);
    if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1000000)) return res.status(400).json({ msg: 'Enter a rupee amount of 0 or more.' });
    await Settings.findOneAndUpdate({ key: 'global' }, { agentMonthlyBudgetInr: v }, { upsert: true });
    res.json({ monthlyBudgetInr: v });
  } catch (e) {
    console.error('Agent budget error:', e.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route GET /api/admin/agents/results?days=30
const results = async (req, res) => { try { res.json(await require('../utils/agentResults').results({ days: req.query.days })); } catch (e) { console.error('[Agents results]', e.message); res.status(500).json({ msg: 'Server Error' }); } };

module.exports = { results, overview, setPaused, setBudget };
