// Sales agent rules: who gets a nudge, which step is due, and the words. Pure functions (no database) so they can be tested.
// Prices are never written in the mail: it links to the plans page, so a price change needs no change here.
const DAY = 86400000;
const STEP_DAYS = [0, 3, 7]; // day 0, day 3, day 7, then stop
const REASONS = ['applicants_waiting', 'job_limit', 'college_full'];

// Which step is due for a nudge row (or a new person)? Returns 0..2, or -1 for none (finished, stopped, or too soon).
const stepDue = (nudge, now = new Date()) => {
  if (!nudge) return 0;
  if (nudge.stopped) return -1;
  const next = nudge.step + 1;
  if (next >= STEP_DAYS.length) return -1;
  return now.getTime() - new Date(nudge.firstAt).getTime() >= STEP_DAYS[next] * DAY ? next : -1;
};

const hasPaidPlan = (u, now = new Date()) => !!(u && u.subscription && u.subscription.price > 0 && u.subscriptionExpiry && new Date(u.subscriptionExpiry) > now);

const COPY = {
  applicants_waiting: (c) => [
    [`${c.applicants} people applied to your jobs`, `You have ${c.applicants} applicants waiting on Velaivaaipu. A paid plan gives you more room to hire. Compare the plans and pick the one that fits.`],
    ['Your applicants are still waiting', `${c.applicants} applicants are still waiting for you. See what each plan includes and choose one.`],
    ['Last note about your applicants', `Your ${c.applicants} applicants are still in your account. Review the plans whenever you are ready.`],
  ],
  job_limit: (c) => [
    ['You have reached your job posting limit', `You have ${c.active} live jobs, which is the most your current plan allows. To post more, choose a plan that fits.`],
    ['Need to post another job?', 'Your plan is at its job limit. See the plans to add more live jobs.'],
    ['Last note about your job limit', 'When you want to post more jobs, the plans page shows what each plan allows.'],
  ],
  college_full: (c) => [
    ['Your college is almost full', `${c.students} of ${c.capacity} student places are used. Campus Starter covers up to 350 students. Book a free demo and we will show you how it works.`],
    ['More places for your students', `Your college has ${c.students} of ${c.capacity} places used. A free demo takes 20 minutes. Reply to this mail and we will set it up.`],
    ['Last note about student places', 'When more students join, the plans page shows how to add places. Reply for a free demo anytime.'],
  ],
};
// ctx: { applicants, active, students, capacity, name }. url: absolute plans link.
const buildMail = (reason, step, ctx = {}, url = 'https://velaivaaipu.in/plans') => {
  const pick = (COPY[reason] || COPY.job_limit)(ctx)[Math.min(Math.max(step, 0), 2)];
  const name = String(ctx.name || '').split(/\s+/)[0].slice(0, 40) || 'there';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return { subject: pick[0], title: pick[0], html: `<p>Hi ${esc(name)},</p><p>${esc(pick[1])}</p><p><a href="${esc(url)}" style="background:#10b981;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">See plans</a></p>` };
};

// Which reason applies to a company/recruiter? Highest-value first. null = leave alone.
const companyReason = ({ paid, active, limit, applicants }) => {
  if (paid) return null;
  if (limit > 0 && active >= limit) return { reason: 'job_limit', ctx: { active } };
  if (applicants >= 5) return { reason: 'applicants_waiting', ctx: { applicants } };
  return null;
};
const collegeReason = ({ tier, students, capacity }) => (tier === 'campus_free' && capacity > 0 && students >= capacity * 0.8 ? { reason: 'college_full', ctx: { students, capacity } } : null);

module.exports = { STEP_DAYS, REASONS, stepDue, hasPaidPlan, buildMail, companyReason, collegeReason };
