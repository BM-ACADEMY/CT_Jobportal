// Daily post agent (OFF unless DAILY_POST_AGENT_ENABLED=true). 07:30 India time: drafts the day's Instagram caption and
// WhatsApp Channel text from new jobs, and the government jobs digest. Drafts only: a person approves in the admin panel.
// Posting: DAILY_POST_ROUTE=manual (default; a person pastes the text). Meta or Postiz posting is added only after Kamar picks one.
const { pickJobs, instagramCaption, channelText } = require('../utils/dailyPost');
const { buildDigest } = require('../utils/govtDigest');
const enabled = (env = process.env) => env.DAILY_POST_AGENT_ENABLED === 'true';
const istDay = (now = new Date()) => new Date(now.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
const save = async (kind, day, fields) => {
  const DailyPost = require('../models/DailyPost');
  try { return await DailyPost.create({ kind, day, ...fields }); } catch (e) { if (e.code === 11000) return null; throw e; } // one row a day
};

const runDailyPostDraft = async ({ env = process.env, now = new Date() } = {}) => {
  if (!enabled(env)) return { skipped: true };
  const Job = require('../models/Job'); const GovtNotice = require('../models/GovtNotice');
  const day = istDay(now); const out = {};
  const jobs = pickJobs(await Job.find({ status: 'active', createdAt: { $gte: new Date(now.getTime() - 86400000) } }).populate('company', 'name is_verified').sort({ createdAt: -1 }).limit(40).lean(), { now });
  if (jobs.length) {
    const row = await save('jobs', day, { instagram: instagramCaption(jobs[0]), channel: channelText(jobs, now), jobIds: jobs.map((j) => j._id) });
    out.jobs = row ? jobs.length : 'exists'; if (row) require('../utils/agentEvents').record('daily_post', 'post_drafted', 'jobs');
  } else out.jobs = 0; // nothing good today: nothing is posted
  const notices = await GovtNotice.find({ status: 'new', kind: 'recruitment', createdAt: { $gte: new Date(now.getTime() - 86400000) } }).limit(10).lean();
  if (notices.length) {
    const d = buildDigest(notices, { date: now });
    if (d.items.length) { const row = await save('govt', day, { channel: d.text, note: d.dropped.length ? `${d.dropped.length} non-official link(s) dropped` : '' }); out.govt = row ? d.items.length : 'exists'; if (row) require('../utils/agentEvents').record('daily_post', 'post_drafted', 'govt'); }
  }
  return out;
};
module.exports = { runDailyPostDraft, enabled, istDay };
