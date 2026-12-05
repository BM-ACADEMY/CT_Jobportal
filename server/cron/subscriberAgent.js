// 11:00 India time: looks after paying customers. OFF unless SUBSCRIBER_AGENT_ENABLED=true.
// 1) Each paying customer who is not using what they bought gets one in-app message (max one per 7 days; no email, no money touched).
// 2) The Super Admin gets one short list of who needs a personal call: idle, no live job, unread applicants, pack ending.
const { assess, nudgeDue } = require('../utils/subscriberHealth');
const enabled = (env = process.env) => env.SUBSCRIBER_AGENT_ENABLED === 'true';
const LABEL = { idle: 'Not logging in', no_job: 'No live job', applicants_waiting: 'Applicants waiting', pack_expiring: 'Pack ending' };

const runSubscriberAgent = async ({ env = process.env, now = new Date(), deps } = {}) => {
  if (!enabled(env)) return { skipped: true };
  try {
    const d = deps || (() => {
      const User = require('../models/User');
      const Job = require('../models/Job');
      const Application = require('../models/Application');
      const { notifyUsers, notifyRoles } = require('../utils/inAppNotifications');
      return {
        customers: () => User.find({ isDeleted: { $ne: true }, $or: [{ subscriptionExpiry: { $gt: now } }, { 'purchasedFeatures.isActive': true }] })
          .populate('subscription', 'name price').populate('role', 'name').limit(500),
        context: async (u) => {
          const isCompany = ['company', 'recruiter'].includes(u.role?.name);
          if (!isCompany) return { isCompany: false };
          const [activeJobs, jobs] = await Promise.all([Job.countDocuments({ recruiter: u._id, status: 'active' }), Job.find({ recruiter: u._id }).select('_id').lean()]);
          const pendingApplicants = jobs.length ? await Application.countDocuments({ job: { $in: jobs.map((j) => j._id) }, status: 'pending' }) : 0;
          return { isCompany: true, activeJobs, pendingApplicants };
        },
        nudge: (u, n) => notifyUsers({ recipientIds: [u._id], title: n.title, message: n.message, type: 'general', link: n.link, email: false }),
        report: (title, message, html) => notifyRoles({ roles: ['admin'], title, message, type: 'admin_digest', link: '/admin/users', emailBody: html }),
      };
    })();
    const rows = []; let nudged = 0;
    for (const u of await d.customers()) {
      const a = assess(u, await d.context(u), now);
      if (!a || a.state === 'ok') continue;
      rows.push({ name: u.name || u.email || 'Customer', state: a.state, reason: a.reason });
      if (nudgeDue(a, u.successNudgeAt, now)) { await d.nudge(u, a.nudge); u.successNudgeAt = now; await u.save(); nudged += 1; }
    }
    if (rows.length) {
      const top = rows.slice(0, 15);
      const html = `<p><strong>${rows.length}</strong> paying customer${rows.length === 1 ? '' : 's'} may need a personal call today:</p><ul style="padding-left:18px">${top.map((r) => `<li>${String(r.name).replace(/[<>&]/g, '')} - ${LABEL[r.state]}: ${r.reason}</li>`).join('')}</ul>${rows.length > top.length ? `<p>And ${rows.length - top.length} more.</p>` : ''}`;
      await d.report(`${rows.length} paying customers need attention`, `${rows.length} paying customers are not using what they bought. ${nudged} were nudged in the app.`, html);
    }
    return { flagged: rows.length, nudged };
  } catch (err) { console.error('[Subscriber agent] failed:', err.message); return { error: err.message }; }
};
module.exports = { runSubscriberAgent, enabled };
