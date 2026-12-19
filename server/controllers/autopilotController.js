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
// PUT /api/admin/autopilot/enquiries/:id/demo { slot } : Kamar books a demo slot for the college
const bookDemo = async (req, res) => {
  try {
    const m = await ContactMessage.findById(req.params.id);
    if (!m) return res.status(404).json({ msg: 'Not found' });
    const slot = String(req.body && req.body.slot || '').slice(0, 40);
    if (!slot) return res.status(400).json({ msg: 'Slot required' });
    m.demo = { slot, status: 'booked' }; await m.save();
    require('../utils/afraOsLead').logLead({ name: m.name, email: m.email, source: 'college-enquiry', status: 'demo_booked', note: slot, externalId: `contact:${m._id}` }).catch(() => {});
    res.json(m);
  } catch (e) { fail(res, e); }
};
module.exports = { listPosts, updatePost, flaggedJobs, enquiries, bookDemo };
