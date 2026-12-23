// "What did the agents achieve?" for the admin Agents page. Counts only real rows: agent runs, recorded events, and real payments.
// Revenue = payments (completed, GST included) made by people the sales agent mailed, within 30 days after the first mail.
const LABELS = {
  job_approved: 'Job posts checked and cleared', job_flagged: 'Job posts flagged for a person', job_held: 'Job posts held automatically',
  reply_drafted: 'College replies drafted', reply_sent: 'College replies sent', demo_booked: 'Demos booked', lead_logged: 'Leads logged in Afra OS',
  post_drafted: 'Daily posts drafted', mail_sent: 'Mails sent', converted: 'Free users who became paid', candidate_counted: 'Candidate events counted (no lead record)', trial_started: 'College trials started', signed_up: 'Outreach contacts who signed up',
};
const sinceOf = (days, now = new Date()) => new Date(now.getTime() - Math.min(Math.max(Number(days) || 30, 1), 365) * 86400000);

const results = async ({ days = 30, now = new Date() } = {}) => {
  const AgentRun = require('../models/AgentRun'); const AgentEvent = require('../models/AgentEvent');
  const SalesNudge = require('../models/SalesNudge'); const Payment = require('../models/Payment');
  const since = sinceOf(days, now);
  const [runs, events, nudged, paid] = await Promise.all([
    AgentRun.aggregate([{ $match: { startedAt: { $gte: since }, agent: { $nin: ['budget_alert', 'failure_alert'] } } }, { $group: { _id: '$agent', runs: { $sum: 1 }, failed: { $sum: { $cond: [{ $eq: ['$status', 'error'] }, 1, 0] } }, cost: { $sum: '$costInr' } } }]),
    AgentEvent.aggregate([{ $match: { at: { $gte: since } } }, { $group: { _id: { agent: '$agent', type: '$type' }, n: { $sum: 1 } } }]),
    SalesNudge.countDocuments({ firstAt: { $gte: since } }),
    Payment.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: since } } },
      { $lookup: { from: 'salesnudges', localField: 'user', foreignField: 'user', as: 'n' } },
      { $unwind: '$n' },
      { $match: { $expr: { $and: [{ $gte: ['$createdAt', '$n.firstAt'] }, { $lte: ['$createdAt', { $add: ['$n.firstAt', 30 * 86400000] }] }] } } },
      { $group: { _id: '$user', amount: { $sum: '$amount' } } },
      { $group: { _id: null, buyers: { $sum: 1 }, revenue: { $sum: '$amount' } } },
    ]),
  ]);
  const byAgent = {};
  for (const r of runs) byAgent[r._id] = { agent: r._id, runs: r.runs, failedRuns: r.failed, aiCostInr: Math.round(r.cost * 100) / 100, achievements: [] };
  for (const e of events) {
    const a = byAgent[e._id.agent] || (byAgent[e._id.agent] = { agent: e._id.agent, runs: 0, failedRuns: 0, aiCostInr: 0, achievements: [] });
    a.achievements.push({ type: e._id.type, label: LABELS[e._id.type] || e._id.type, count: e.n });
  }
  const sale = paid[0] || { buyers: 0, revenue: 0 };
  return { days: Math.round((now - since) / 86400000), since, agents: Object.values(byAgent), sales: { usersMailed: nudged, buyers: sale.buyers, revenueInr: Math.round(sale.revenue * 100) / 100, note: 'Payments by mailed users within 30 days of the first mail, GST included.' } };
};
module.exports = { results, LABELS, sinceOf };
