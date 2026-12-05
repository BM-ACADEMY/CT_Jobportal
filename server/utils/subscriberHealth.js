// Subscriber success agent: is a paying customer actually getting value? Pure rules, no database.
// u: { name, subscription: { name, price }, subscriptionExpiry, purchasedFeatures: [{ featureKey, isActive, usageLeft, expiresAt, purchasedAt }], lastLoginAt }
// ctx: { activeJobs, pendingApplicants, isCompany }
const DAY = 86400000;
const days = (from, now) => (now.getTime() - new Date(from).getTime()) / DAY;

const livePacks = (u, now) => (u.purchasedFeatures || []).filter((f) => f.isActive && Number(f.usageLeft) > 0 && (!f.expiresAt || new Date(f.expiresAt) > now));
const hasPaidPlan = (u, now) => !!(u.subscription && u.subscription.price > 0 && u.subscriptionExpiry && new Date(u.subscriptionExpiry) > now);

// Returns null for a customer who is not paying, else { state, reason, nudge: { title, message, link } }.
// state: 'ok' | 'idle' | 'no_job' | 'applicants_waiting' | 'pack_expiring'. One state per customer: the most useful one to act on.
const assess = (u, ctx = {}, now = new Date()) => {
  const packs = livePacks(u, now);
  const plan = hasPaidPlan(u, now);
  if (!plan && !packs.length) return null;
  const first = String(u.name || '').split(' ')[0] || 'there';
  const loginAge = u.lastLoginAt ? days(u.lastLoginAt, now) : 999;

  const expiring = packs.find((f) => f.expiresAt && days(now, f.expiresAt) >= -7 && new Date(f.expiresAt) > now);
  if (expiring) {
    const left = Math.max(0, Math.round(days(expiring.expiresAt, now) * -1));
    return { state: 'pack_expiring', reason: `A pack you sold (${expiring.featureKey}) ends in ${left} day${left === 1 ? '' : 's'} with ${expiring.usageLeft} use${expiring.usageLeft === 1 ? '' : 's'} left.`,
      nudge: { title: 'Your pack is about to end', message: `Hi ${first}, your ${expiring.featureKey} pack ends in ${left} day${left === 1 ? '' : 's'} and ${expiring.usageLeft} use${expiring.usageLeft === 1 ? ' is' : 's are'} still left. Use them before they expire.`, link: '/company/dashboard' } };
  }
  if (ctx.isCompany && (ctx.pendingApplicants || 0) >= 5) {
    return { state: 'applicants_waiting', reason: `${ctx.pendingApplicants} applicants are waiting and unread.`,
      nudge: { title: `${ctx.pendingApplicants} applicants are waiting`, message: `Hi ${first}, ${ctx.pendingApplicants} job seekers applied and are waiting for a reply. Open them, shortlist the right ones and answer the rest.`, link: '/company/applicants' } };
  }
  if (ctx.isCompany && plan && (ctx.activeJobs || 0) === 0) {
    return { state: 'no_job', reason: 'Paid plan, but no live job right now.',
      nudge: { title: 'Your plan is ready to use', message: `Hi ${first}, you have a paid plan but no live job. Post a job to start getting applicants.`, link: '/company/jobs/new' } };
  }
  if (loginAge >= 7) {
    return { state: 'idle', reason: `Has not logged in for ${Math.floor(Math.min(loginAge, 999))} days.`,
      nudge: { title: 'Your plan is waiting for you', message: `Hi ${first}, you have not visited in a while. Your plan is active; log in to see what is new.`, link: '/' } };
  }
  return { state: 'ok', reason: 'Using what they bought.', nudge: null };
};

// One nudge per customer every 7 days, and none for the people who are fine.
const nudgeDue = (a, lastNudgeAt, now = new Date()) => !!(a && a.nudge && (!lastNudgeAt || days(lastNudgeAt, now) >= 7));

module.exports = { assess, nudgeDue, hasPaidPlan, livePacks };
