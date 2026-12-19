// Autopilot (OFF unless AUTOPILOT_AGENT_ENABLED=true; run it through agentGuard so the ₹ cap and run log apply).
//  - runJobReview: checks active jobs not yet reviewed (rules only, no AI), records approve/flag. Never hides a job.
//  - runEnquiryDrafts: drafts a reply and demo slots for new contact messages, for Kamar to approve. Never sends it.
//  - runDailyReport: one message to the admins: counts, flagged posts, AI spend. Counts only.
// Models are loaded lazily so the rules can be tested without a database.
const { reviewJob, isCollege, buildEnquiryReply, demoSlots, buildDailyReport } = require('../utils/autopilot');
const enabled = (env = process.env) => env.AUTOPILOT_AGENT_ENABLED === 'true';
const DAY = 86400000;

const runJobReview = async ({ env = process.env, limit = 200 } = {}) => {
  if (!enabled(env)) return { skipped: true };
  const Job = require('../models/Job');
  const jobs = await Job.find({ status: 'active', 'autopilot.decision': { $exists: false }, createdAt: { $gte: new Date(Date.now() - 3 * DAY) } }).populate('company', 'is_verified name').limit(limit);
  let approved = 0; let flagged = 0;
  for (const job of jobs) {
    const dupCount = await Job.countDocuments({ _id: { $ne: job._id }, title: job.title, company: job.company && (job.company._id || job.company), status: 'active' });
    const r = reviewJob({ job, company: job.company, dupCount });
    job.autopilot = { decision: r.decision, reasons: r.reasons, at: new Date() };
    await job.save();
    if (r.decision === 'approve') approved += 1; else flagged += 1;
  }
  return { checked: jobs.length, approved, flagged };
};

const runEnquiryDrafts = async ({ env = process.env, limit = 20 } = {}) => {
  if (!enabled(env)) return { skipped: true };
  const ContactMessage = require('../models/ContactMessage');
  const msgs = await ContactMessage.find({ status: 'new', 'replyDraft.draftedAt': { $exists: false } }).limit(limit);
  const slots = demoSlots({ env });
  let drafted = 0;
  for (const m of msgs) {
    const d = buildEnquiryReply({ name: m.name, subject: m.subject, message: m.message }, { slots });
    m.replyDraft = { ...d, draftedAt: new Date() };
    if (isCollege(m)) m.demo = { status: 'offered' };
    await m.save(); drafted += 1;
  }
  return { drafted };
};

const gather = async (now = new Date()) => {
  const Job = require('../models/Job'); const User = require('../models/User'); const Role = require('../models/Role');
  const ContactMessage = require('../models/ContactMessage'); const AgentRun = require('../models/AgentRun');
  const agentGuard = require('../utils/agentGuard');
  const since = new Date(now.getTime() - DAY);
  const roles = await Role.find({ name: { $in: ['jobseeker', 'recruiter', 'company'] } }).select('_id name').lean();
  const ids = (names) => roles.filter((r) => names.includes(r.name)).map((r) => r._id);
  const [reviewed, newCompanies, newSeekers, enquiries, demos, spent] = await Promise.all([
    Job.find({ 'autopilot.at': { $gte: since } }).select('title autopilot').lean(),
    User.countDocuments({ createdAt: { $gte: since }, role: { $in: ids(['recruiter', 'company']) } }),
    User.countDocuments({ createdAt: { $gte: since }, role: { $in: ids(['jobseeker']) } }),
    ContactMessage.countDocuments({ createdAt: { $gte: since } }),
    ContactMessage.countDocuments({ 'demo.status': 'booked', updatedAt: { $gte: since } }),
    agentGuard.realStore().spentThisMonth(now),
  ]);
  const flagged = reviewed.filter((j) => j.autopilot.decision === 'flag');
  const control = await agentGuard.realStore().getControl();
  return { checked: reviewed.length, approved: reviewed.length - flagged.length, flagged: flagged.length, newCompanies, newSeekers, enquiries, demos, aiSpend: spent, aiBudget: agentGuard.budgetOf(control), flaggedList: flagged.map((j) => ({ title: j.title, reasons: j.autopilot.reasons })) };
};

const runDailyReport = async ({ env = process.env, now = new Date(), data, notify } = {}) => {
  if (!enabled(env)) return { skipped: true };
  const rep = buildDailyReport(data || await gather(now));
  const send = notify || require('../utils/inAppNotifications').notifyRoles;
  await send({ roles: ['admin'], title: rep.subject, message: rep.text, type: 'admin_digest', link: '/admin/dashboard', emailBody: `<pre style="font-family:sans-serif">${rep.text.replace(/</g, '&lt;')}</pre>` });
  return { sent: true };
};

module.exports = { runJobReview, runEnquiryDrafts, runDailyReport, enabled };
