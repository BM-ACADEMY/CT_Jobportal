// 10:35 India time: prepares a private draft first job for up to 5 companies that signed up but never posted.
// OFF unless ACTIVATION_AGENT_ENABLED=true, and it needs the AI to be configured (same env as the assistant); with no AI it does nothing.
// A draft is invisible to job seekers until the company publishes it. The company is told in the app (and by the usual notification mail).
const { buildMessages, parseJobDraft, eligible } = require('../utils/activationAgent');
const enabled = (env = process.env) => env.ACTIVATION_AGENT_ENABLED === 'true';
const textOf = (html) => String(html || '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const runActivationAgent = async ({ env = process.env, now = new Date(), limit = 5, deps } = {}) => {
  if (!enabled(env)) return { skipped: true };
  try {
    const d = deps || (() => {
      const Company = require('../models/Company');
      const User = require('../models/User');
      const Job = require('../models/Job');
      const { fetchNotice } = require('../utils/fairNotice');
      const { resolveProvider, chatCompletion } = require('../utils/aiHelper');
      const { notifyUsers } = require('../utils/inAppNotifications');
      const p = resolveProvider('ASSISTANT', env);
      const since = new Date(now.getTime() - 14 * 86400000);
      const upto = new Date(now.getTime() - 2 * 86400000);
      return {
        ai: p.error ? null : async (messages) => (await chatCompletion({ provider: p, messages, maxTokens: 400 })).text,
        companies: () => Company.find({ createdAt: { $gte: since, $lte: upto }, activationDraftAt: null, hiddenFromPublic: { $ne: true } }).sort({ createdAt: 1 }).limit(60),
        owner: (c) => User.findOne({ company: c._id }).select('_id'),
        jobCount: async (c, owner) => Job.countDocuments({ $or: [{ company: c._id }, { recruiter: owner._id }] }),
        fetchPage: async (u) => { const r = await fetchNotice(/^https?:\/\//i.test(u) ? u.replace(/^http:/i, 'https:') : `https://${u}`); return r.error ? { error: r.error } : { html: r.html }; },
        saveJob: (c, owner, x) => Job.create({ recruiter: owner._id, company: c._id, title: x.title, description: x.description, location: x.location || c.location || '', status: 'draft' }),
        notify: (owner, job) => notifyUsers({ recipientIds: [owner._id], title: 'We prepared your first job', message: 'We drafted a job from your website. Check it, change anything you like, and publish it when you are ready. Nothing is public until you do.', type: 'general', link: `/company/jobs/new?edit=${job._id}` }),
      };
    })();
    if (!d.ai) return { skipped: true, reason: 'AI is not configured' };
    let made = 0;
    for (const c of await d.companies()) {
      if (made >= limit) break;
      const owner = await d.owner(c);
      if (!owner || !eligible(c, await d.jobCount(c, owner), now)) continue;
      c.activationDraftAt = now; await c.save(); // once per company, whatever happens next
      const site = await d.fetchPage(c.website || c.website_url);
      if (site.error) continue;
      let draft = null;
      try { draft = parseJobDraft(await d.ai(buildMessages(c, textOf(site.html)))); } catch { draft = null; }
      if (!draft) continue;
      const job = await d.saveJob(c, owner, draft);
      await d.notify(owner, job);
      made += 1;
    }
    return { drafted: made };
  } catch (err) { console.error('[Activation agent] failed:', err.message); return { error: err.message }; }
};
module.exports = { runActivationAgent, enabled };
