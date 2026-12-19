// CT shortlist: candidates a Telecaller has picked for a requirement. Gate: ct_requirement_manage.
// Candidate data is read from the User profile at view time (nothing is copied). Deleted users drop out.
const { signedResume } = require('./ctRecruitmentController');
const { logCtAccess } = require('../utils/ctAccessLog');

const OBJECT_ID = /^[a-f\d]{24}$/i;
const MAX_ROWS = 200;
const FIELDS = 'name isDeleted isAdminBlocked profile.phone profile.location profile.skills profile.resumeUrl';

const logOrFail = async (req, res, entry) => {
  if (await logCtAccess(req, entry)) return true;
  res.status(503).json({ msg: 'Could not record this action. Try again.' });
  return false;
};

const shapeRow = (s) => ({
  _id: s.candidate._id,
  name: s.candidate.name || '',
  phone: s.candidate.profile?.phone || '',
  location: s.candidate.profile?.location || '',
  skills: s.candidate.profile?.skills || [],
  resumeLink: signedResume(s.candidate.profile?.resumeUrl),
  note: s.note || '',
  addedAt: s.createdAt,
});

// GET /api/ct/requirements/:id/shortlist
const list = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    const CtShortlist = require('../models/CtShortlist');
    const id = String(req.params.id);
    if (!OBJECT_ID.test(id)) return res.status(400).json({ msg: 'Bad id.' });
    if (!(await CtRequirement.findById(id).select('_id').lean())) return res.status(404).json({ msg: 'Requirement not found.' });
    const rows = await CtShortlist.find({ requirement: id }).sort({ createdAt: -1 }).limit(MAX_ROWS).populate('candidate', FIELDS).lean();
    const live = rows.filter((s) => s.candidate && !s.candidate.isDeleted);
    if (!(await logOrFail(req, res, { action: 'ct_shortlist_view', description: 'Viewed the shortlist of a CT requirement' }))) return;
    res.set('Cache-Control', 'no-store');
    res.json({ total: live.length, shortlisted: live.map(shapeRow) });
  } catch (e) {
    console.error('CT shortlist list:', e.message);
    res.status(500).json({ msg: 'Could not load the shortlist' });
  }
};

// POST /api/ct/requirements/:id/shortlist  Body: { candidateId, note? }   (adding twice is not an error and adds nothing)
const add = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    const CtShortlist = require('../models/CtShortlist');
    const User = require('../models/User');
    const Role = require('../models/Role');
    const id = String(req.params.id);
    const candidateId = req.body && req.body.candidateId;
    if (!OBJECT_ID.test(id) || typeof candidateId !== 'string' || !OBJECT_ID.test(candidateId)) return res.status(400).json({ msg: 'Bad id.' });
    const note = typeof (req.body && req.body.note) === 'string' ? req.body.note.trim() : '';
    if (note.length > 500) return res.status(400).json({ msg: 'Note is too long (500 characters at most).' });
    const requirement = await CtRequirement.findById(id).select('status').lean();
    if (!requirement) return res.status(404).json({ msg: 'Requirement not found.' });
    if (requirement.status === 'Closed') return res.status(400).json({ msg: 'This requirement is closed. Re-open it to add people.' });
    const role = await Role.findOne({ name: 'jobseeker' }).select('_id').lean();
    const user = await User.findById(candidateId).select('role isDeleted isAdminBlocked').lean();
    if (!user || user.isDeleted || user.isAdminBlocked || !role || String(user.role) !== String(role._id)) {
      return res.status(404).json({ msg: 'Candidate not found.' });
    }
    let created = true;
    try {
      await CtShortlist.create({ requirement: id, candidate: candidateId, addedBy: req.user.id, note });
    } catch (err) {
      if (err && err.code === 11000) created = false; else throw err;
    }
    if (created && !(await logOrFail(req, res, { action: 'ct_shortlist_change', description: 'Added a candidate to a CT shortlist' }))) return;
    res.status(created ? 201 : 200).json({ ok: true, alreadyShortlisted: !created });
  } catch (e) {
    console.error('CT shortlist add:', e.message);
    res.status(500).json({ msg: 'Could not add to the shortlist' });
  }
};

// DELETE /api/ct/requirements/:id/shortlist/:candidateId
const remove = async (req, res) => {
  try {
    const CtShortlist = require('../models/CtShortlist');
    const { id, candidateId } = req.params;
    if (!OBJECT_ID.test(String(id)) || !OBJECT_ID.test(String(candidateId))) return res.status(400).json({ msg: 'Bad id.' });
    const out = await CtShortlist.deleteOne({ requirement: id, candidate: candidateId });
    if (!out || !out.deletedCount) return res.status(404).json({ msg: 'Not on the shortlist.' });
    if (!(await logOrFail(req, res, { action: 'ct_shortlist_change', description: 'Removed a candidate from a CT shortlist' }))) return;
    res.json({ ok: true });
  } catch (e) {
    console.error('CT shortlist remove:', e.message);
    res.status(500).json({ msg: 'Could not remove from the shortlist' });
  }
};

// GET /api/ct/candidates/:userId/resume  -> fresh signed link for a Matches or Shortlisted row. Logged.
const resumeLink = async (req, res) => {
  try {
    const User = require('../models/User');
    const Role = require('../models/Role');
    const id = String(req.params.userId);
    if (!OBJECT_ID.test(id)) return res.status(400).json({ msg: 'Bad id.' });
    const role = await Role.findOne({ name: 'jobseeker' }).select('_id').lean();
    const u = await User.findById(id).select('role isDeleted isAdminBlocked profile.resumeUrl').lean();
    if (!u || u.isDeleted || u.isAdminBlocked || !role || String(u.role) !== String(role._id)) return res.status(404).json({ msg: 'Not found.' });
    const link = signedResume(u.profile?.resumeUrl);
    if (!link) return res.status(404).json({ msg: 'No resume on file.' });
    if (!(await logOrFail(req, res, { action: 'ct_resume_view', description: 'Opened a resume from CT matches or shortlist' }))) return;
    res.set('Cache-Control', 'no-store');
    res.json({ url: link });
  } catch (e) {
    console.error('CT candidate resume:', e.message);
    res.status(500).json({ msg: 'Could not open the resume' });
  }
};

module.exports = { list, add, remove, resumeLink, shapeRow, MAX_ROWS };
