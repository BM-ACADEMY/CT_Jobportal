// Admin API for the autopilot agents (no screens: the developers build the UI). All routes sit behind the existing admin guard.
const DailyPost = require('../models/DailyPost');
const ContactMessage = require('../models/ContactMessage');
const Job = require('../models/Job');

const fail = (res, e) => { console.error('[Autopilot API]', e.message); res.status(500).json({ msg: 'Server Error' }); };

// GET /api/admin/daily-posts?status=draft
const listPosts = async (req, res) => { try { const q = req.query.status ? { status: String(req.query.status) } : {}; res.json(await DailyPost.find(q).sort({ day: -1 }).limit(60).lean()); } catch (e) { fail(res, e); } };
// PUT /api/admin/daily-posts/:id  { action: 'approve' | 'posted' | 'skip', instagram?, channel? }
const updatePost = async (req, res) => {
  try {
    const row = await DailyPost.findById(req.params.id);
    if (!row) return res.status(404).json({ msg: 'Not found' });
    const { action, instagram, channel } = req.body || {};
    if (typeof instagram === 'string' && row.status === 'draft') row.instagram = instagram.slice(0, 2200);
    if (typeof channel === 'string' && row.status === 'draft') row.channel = channel.slice(0, 4000);
    const next = { approve: 'approved', posted: 'posted', skip: 'skipped' }[action];
    if (!next) { if (action !== undefined) return res.status(400).json({ msg: 'Unknown action' }); }
    else if (next === 'posted' && row.status !== 'approved') return res.status(409).json({ msg: 'Approve it first' });
    else row.status = next;
    await row.save(); res.json(row);
  } catch (e) { fail(res, e); }
};
// GET /api/admin/autopilot/flagged: jobs the autopilot flagged for a person
const flaggedJobs = async (req, res) => { try { res.json(await Job.find({ 'autopilot.decision': 'flag' }).sort({ 'autopilot.at': -1 }).limit(100).select('title location autopilot company').populate('company', 'name').lean()); } catch (e) { fail(res, e); } };
// GET /api/admin/autopilot/enquiries: enquiries with a drafted reply
const enquiries = async (req, res) => { try { res.json(await ContactMessage.find({ 'replyDraft.draftedAt': { $exists: true } }).sort({ createdAt: -1 }).limit(100).lean()); } catch (e) { fail(res, e); } };
// PUT /api/admin/autopilot/enquiries/:id/demo { slot } : an admin books a demo slot for the college (same steps as the mail link)
const bookDemo = async (req, res) => {
  try {
    const m = await ContactMessage.findById(req.params.id);
    if (!m) return res.status(404).json({ msg: 'Not found' });
    const slot = String(req.body && req.body.slot || '').slice(0, 40);
    if (!slot) return res.status(400).json({ msg: 'Slot required' });
    res.json({ ...(await require('../utils/demoBooking').bookDemo(m, slot)) });
  } catch (e) { fail(res, e); }
};

// POST /api/admin/outreach/prospects  { prospects: [{ email, company, contactName, sourceUrl }] }  (max 200, a public source link is required for each)
const importProspects = async (req, res) => {
  try {
    const OutreachProspect = require('../models/OutreachProspect'); const { cleanProspect } = require('../utils/outreach');
    const list = Array.isArray(req.body && req.body.prospects) ? req.body.prospects.slice(0, 200) : [];
    let added = 0; const skipped = [];
    for (const r of list) {
      const c = cleanProspect(r); if (!c.ok) { skipped.push({ email: String((r && r.email) || ''), why: c.why }); continue; }
      try { await OutreachProspect.create({ ...c.row, addedBy: String((req.user && (req.user.email || req.user._id)) || '') }); added += 1; }
      catch (e) { if (e.code === 11000) skipped.push({ email: c.row.email, why: 'already_added' }); else throw e; }
    }
    res.json({ added, skipped });
  } catch (e) { fail(res, e); }
};
// GET /api/admin/outreach  counts and the latest rows
const outreachList = async (req, res) => {
  try {
    const OutreachProspect = require('../models/OutreachProspect');
    const [byState, rows] = await Promise.all([OutreachProspect.aggregate([{ $group: { _id: { $cond: [{ $ne: ['$stopped', ''] }, '$stopped', { $cond: [{ $lt: ['$step', 0] }, 'waiting', 'mailing'] }] }, n: { $sum: 1 } } }]), OutreachProspect.find().sort({ createdAt: -1 }).limit(100).lean()]);
    res.json({ counts: Object.fromEntries(byState.map((x) => [x._id, x.n])), rows });
  } catch (e) { fail(res, e); }
};
// PUT /api/admin/outreach/:id/replied  (a person marks that the company wrote back: the agent stops)
const outreachReplied = async (req, res) => {
  try { const r = await require('../models/OutreachProspect').findByIdAndUpdate(req.params.id, { $set: { stopped: 'replied' } }, { new: true }); if (!r) return res.status(404).json({ msg: 'Not found' }); require('../utils/afraOsLead').logLead({ source: 'outreach', status: 'replied', name: r.company, email: r.email }); res.json(r); }
  catch (e) { fail(res, e); }
};

// POST /api/admin/colleges/:id/trial  { students?: 250, days?: 14 }  One free trial per college: more student places that end by themselves.
const startTrial = async (req, res) => {
  try {
    const College = require('../models/College'); const c = await College.findById(req.params.id).populate('tpoUser', 'name email');
    if (!c) return res.status(404).json({ msg: 'Not found' });
    const now = new Date();
    if (c.trialUsedAt) return res.status(409).json({ msg: 'This college already had its free trial.' });
    if (c.extraUntil && new Date(c.extraUntil) > now) return res.status(409).json({ msg: 'This college already has extra places running.' });
    const students = Math.min(Math.max(parseInt(req.body && req.body.students, 10) || 250, 10), 500); const days = Math.min(Math.max(parseInt(req.body && req.body.days, 10) || 14, 1), 30);
    c.extraStudents = students; c.extraUntil = new Date(now.getTime() + days * 86400000); c.trialUsedAt = now; await c.save();
    require('../utils/agentEvents').record('sales', 'trial_started', String(c._id));
    if (c.tpoUser) require('../utils/afraOsLead').logLead({ source: 'campus-trial', status: 'trial', name: c.name, email: c.tpoUser.email, note: `${students} extra places for ${days} days` });
    res.json({ extraStudents: c.extraStudents, extraUntil: c.extraUntil });
  } catch (e) { fail(res, e); }
};
module.exports = { startTrial, importProspects, outreachList, outreachReplied, listPosts, updatePost, flaggedJobs, enquiries, bookDemo };
