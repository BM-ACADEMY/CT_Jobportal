// Outreach agent (OFF unless OUTREACH_AGENT_ENABLED=true; runs through agentGuard). 12:30 India time.
// VV-5: it cannot send by itself. It mails only contacts that came through AllianceOS first (approvedBy 'allianceos' with a batch id).
// Contacts added by hand in admin, or sent to the intake without via=allianceos, are stored but never mailed.
// Mails business hiring contacts that the admin imported from public listings: day 0 and day 3 only, never users, never copied posts.
// Stops at once for anyone who unsubscribed, replied (admin marks it) or already has a Velaivaaipu account. One-day cap: OUTREACH_MAX_PER_DAY (default 20).
const outreach = require('../utils/outreach');
const events = require('../utils/agentEvents');
const enabled = (env = process.env) => env.OUTREACH_AGENT_ENABLED === 'true';

const runOutreach = async ({ env = process.env, now = new Date() } = {}) => {
  if (!enabled(env)) return { skipped: true };
  if (!env.API_PUBLIC_URL) return { skipped: 'no_unsubscribe_link' }; // never send without a working unsubscribe link
  const OutreachProspect = require('../models/OutreachProspect'); const User = require('../models/User');
  const sendEmail = require('../utils/sendEmail'); const { logLead } = require('../utils/afraOsLead');
  const max = Number(env.OUTREACH_MAX_PER_DAY || 20);
  let sent = 0; let stopped = 0;
  const rows = await OutreachProspect.find({ stopped: '', approvedBy: 'allianceos' }) // VV-5: nothing that did not come through AllianceOS.sort({ createdAt: 1 }).limit(500);
  for (const p of rows) {
    if (sent >= max) break;
    if (await User.exists({ email: p.email })) { p.stopped = 'signed_up'; await p.save(); stopped += 1; events.record('outreach', 'signed_up', p.email.split('@')[1]); logLead({ source: 'outreach', status: 'converted', name: p.company, email: p.email, note: 'Signed up after outreach' }); continue; }
    const step = outreach.stepDue(p, now);
    if (step < 0) { if (p.step >= outreach.STEP_DAYS.length - 1) { p.stopped = 'done'; await p.save(); } continue; }
    const mail = outreach.buildMail(step, p, env);
    const ok = await sendEmail({ email: p.email, subject: mail.subject, html: mail.html, headers: { 'List-Unsubscribe': `<${mail.unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }, ...(env.OUTREACH_FROM ? { from: env.OUTREACH_FROM } : {}) });
    if (!ok) continue;
    if (step === 0) p.firstAt = now;
    p.step = step; p.lastAt = now; await p.save();
    sent += 1; events.record('outreach', 'mail_sent', `step${step}`);
    if (step === 0) logLead({ source: 'outreach', status: 'new', name: p.company, email: p.email, note: `Public hiring contact: ${p.sourceUrl}` });
  }
  return { sent, stopped };
};
module.exports = { runOutreach, enabled };
