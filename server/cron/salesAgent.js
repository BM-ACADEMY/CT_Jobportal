// Sales agent (OFF unless SALES_AGENT_ENABLED=true; runs through agentGuard). 11:30 India time.
// Finds FREE users who hit a limit (job limit, many applicants waiting, college nearly full), mails them once on day 0, 3 and 7,
// then stops. It stops early if they buy or unsubscribe. Same one-mail-a-day rule as the lifecycle mails. No AI, no prices in the mail.
// Big idea in one line: the mail names the exact limit and links to the plans page; revenue is counted from real payments afterwards.
const sales = require('../utils/salesAgent');
const events = require('../utils/agentEvents');
const enabled = (env = process.env) => env.SALES_AGENT_ENABLED === 'true';
const DAY = 86400000;

const runSalesAgent = async ({ env = process.env, now = new Date() } = {}) => {
  if (!enabled(env)) return { skipped: true };
  const User = require('../models/User'); const Job = require('../models/Job'); const College = require('../models/College');
  const CollegeStudent = require('../models/CollegeStudent'); const SalesNudge = require('../models/SalesNudge'); const EmailLog = require('../models/EmailLog');
  const sendEmail = require('../utils/sendEmail'); const mailer = require('../utils/lifecycleEmails'); const { getEffectivePlanLimit } = require('../utils/getEffectivePlanLimit');
  const max = Number(env.SALES_MAX_PER_RUN || 40); const plansUrl = `${String(env.FRONTEND_URL || 'https://velaivaaipu.in').replace(/\/$/, '')}/plans`;
  let sent = 0; let stopped = 0;

  const send = async (user, reason, ctx) => {
    if (sent >= max || !user || !user.email || /\.portal$/i.test(user.email) || (user.emailPrefs && user.emailPrefs.marketingOptOut)) return;
    let n = await SalesNudge.findOne({ user: user._id, reason });
    if (n && !n.stopped && sales.hasPaidPlan(user, now)) { n.stopped = 'bought'; await n.save(); stopped += 1; events.record('sales', 'converted', String(user._id)); return; }
    const step = sales.stepDue(n, now);
    if (step < 0) return;
    if (await EmailLog.exists({ user: user._id, sentAt: { $gte: new Date(now.getTime() - 20 * 3600000) } })) return; // one mail a day, shared with lifecycle mails
    const mail = sales.buildMail(reason, step, { ...ctx, name: user.name }, plansUrl);
    try { await EmailLog.create({ user: user._id, key: `sales_${reason}_${step}` }); } catch (e) { if (e.code === 11000) return; throw e; }
    const ok = await sendEmail({ email: user.email, subject: mail.subject, html: mailer.lifecycleWrapper(mail.title, mail.html, user._id), headers: mailer.unsubscribeHeaders(user._id), ...(env.SALES_FROM ? { from: env.SALES_FROM } : {}) });
    if (!ok) { await EmailLog.deleteOne({ user: user._id, key: `sales_${reason}_${step}` }).catch(() => {}); return; }
    if (n) { n.step = step; n.lastAt = now; if (step >= sales.STEP_DAYS.length - 1) n.stopped = 'done'; await n.save(); }
    else await SalesNudge.create({ user: user._id, reason, step: 0, firstAt: now, lastAt: now });
    sent += 1; events.record('sales', 'mail_sent', `${reason}:${step}`);
    if (reason === 'college_full' && step === 0) { // big colleges also get a person: a call task for the demo owner
      require('../utils/inAppNotifications').notifyRoles({ roles: ['admin'], title: 'Call this college (free plan nearly full)', message: `${user.name || user.email}: ${ctx.students} of ${ctx.capacity} places used. A sales mail went out. Please call and offer the free demo.`, type: 'admin_digest', link: '/admin/colleges' }).catch(() => {});
    }
  };

  // Companies and recruiters on a free plan
  const users = await User.find({ isDeleted: { $ne: true }, createdAt: { $lt: new Date(now.getTime() - 3 * DAY) } }).populate('role', 'name').populate('subscription', 'name price').limit(2000);
  for (const u of users) {
    const role = u.role && u.role.name;
    if (!['company', 'recruiter'].includes(role) || sent >= max) continue;
    const jobs = await Job.find({ recruiter: u._id, status: 'active' }).select('applicantsCount').lean();
    if (!jobs.length) continue;
    const limit = await getEffectivePlanLimit(u, role).catch(() => 0);
    const hit = sales.companyReason({ paid: sales.hasPaidPlan(u, now), active: jobs.length, limit, applicants: jobs.reduce((a, j) => a + (j.applicantsCount || 0), 0) });
    if (hit) await send(u, hit.reason, hit.ctx);
  }
  // Free colleges nearly full
  for (const c of await College.find({ subscriptionTier: 'campus_free' }).populate({ path: 'tpoUser', populate: { path: 'subscription', select: 'price' } }).limit(500)) {
    if (sent >= max || !c.tpoUser) continue;
    const students = await CollegeStudent.countDocuments({ college: c._id });
    const capacity = (c.studentLimit || 0) + (c.extraUntil && new Date(c.extraUntil) > now ? c.extraStudents || 0 : 0);
    const hit = sales.collegeReason({ tier: c.subscriptionTier, students, capacity });
    if (hit) await send(c.tpoUser, hit.reason, hit.ctx);
  }
  return { sent, stopped };
};
module.exports = { runSalesAgent, enabled };
