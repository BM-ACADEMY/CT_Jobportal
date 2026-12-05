// Morning brief to the Super Admin at 09:15 India time, by in-app notification and email.
// OFF unless MORNING_BRIEF_ENABLED=true. It only reads counts and sends one message; nothing is changed.
// Models are required lazily so this file loads without a database driver.
const { buildBrief } = require('../utils/morningBrief');
const DAY = 86400000;
const enabled = (env = process.env) => env.MORNING_BRIEF_ENABLED === 'true';

const gather = async (now = new Date()) => {
  const User = require('../models/User');
  const Role = require('../models/Role');
  const Job = require('../models/Job');
  const Application = require('../models/Application');
  const Payment = require('../models/Payment');
  const GovtSource = require('../models/GovtSource');
  const { loadNeedsAction } = require('../utils/needsActionLoader');
  const since = new Date(now.getTime() - DAY);
  const week = new Date(now.getTime() - 7 * DAY);
  const roles = await Role.find({ name: { $in: ['jobseeker', 'recruiter', 'company'] } }).select('_id name').lean();
  const ids = (names) => roles.filter((r) => names.includes(r.name)).map((r) => r._id);
  const companyRoles = ids(['recruiter', 'company']);
  const [newSeekers, newCompanies, newJobs, applications, paid, failedPayments, govtFailing, needs, recentCompanies] = await Promise.all([
    User.countDocuments({ createdAt: { $gte: since }, role: { $in: ids(['jobseeker']) } }),
    User.countDocuments({ createdAt: { $gte: since }, role: { $in: companyRoles } }),
    Job.countDocuments({ createdAt: { $gte: since } }),
    Application.countDocuments({ createdAt: { $gte: since } }),
    Payment.aggregate([{ $match: { status: 'completed', createdAt: { $gte: since } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Payment.countDocuments({ status: 'failed', createdAt: { $gte: since } }),
    GovtSource.find({ active: true, lastError: { $ne: '' } }).select('name lastError').lean(),
    loadNeedsAction(now),
    User.find({ createdAt: { $gte: week }, role: { $in: companyRoles } }).select('_id').lean(),
  ]);
  const withJob = recentCompanies.length ? await Job.distinct('recruiter', { recruiter: { $in: recentCompanies.map((u) => u._id) } }) : [];
  const { items = [], summary = {} } = needs || {};
  return {
    newSeekers, newCompanies, newJobs, applications, revenue: paid[0]?.total || 0, failedPayments,
    companiesNoJob: recentCompanies.length - withJob.length,
    govtFailing: govtFailing.map((g) => ({ name: g.name, error: g.lastError })),
    waiting: summary.total || 0, overdue: summary.overdue || 0, unassigned: summary.unassigned || 0,
    oldest: items.slice(0, 5).map((i) => ({ title: i.title || i.label || 'Item', ageDays: Math.floor((now.getTime() - new Date(i.createdAt || i.since || now).getTime()) / DAY) })),
  };
};

const runMorningBrief = async ({ env = process.env, now = new Date(), data, notify } = {}) => {
  if (!enabled(env)) return { skipped: true };
  try {
    const brief = buildBrief(data || await gather(now));
    const send = notify || require('../utils/inAppNotifications').notifyRoles;
    await send({ roles: ['admin'], title: brief.subject, message: brief.message, type: 'admin_digest', link: '/admin/dashboard', emailBody: brief.html });
    return { sent: true };
  } catch (err) {
    console.error('[Morning brief] failed:', err.message);
    return { error: err.message };
  }
};

module.exports = { runMorningBrief, gather, enabled };
