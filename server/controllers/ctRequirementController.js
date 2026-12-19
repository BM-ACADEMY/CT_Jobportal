// CT requirements: create, edit, list, change status. Gate: ct_requirement_manage (routes/ctRoutes.js).
// No delete route on purpose. Every list view and every change is written to TeamActivityLog.
const { logCtAccess, filterNames } = require('../utils/ctAccessLog');

const STATUSES = ['Open', 'In Progress', 'Closed'];
const EXPERIENCE = ['', 'fresher', 'under_2_years', '2_to_5_years', 'over_5_years'];
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 25;
const OBJECT_ID = /^[a-f\d]{24}$/i;

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : null);

// Checks a body. `partial` (edit) only checks the fields that were sent. Returns { error } or { value }.
// Anything not in the list (createdBy, status on edit, _id) is dropped, never copied.
const validateBody = (body = {}, { partial = false } = {}) => {
  const value = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);

  if (has('title') || !partial) {
    const t = clean(body.title, 121);
    if (!t) return { error: 'Title is required.' };
    if (t.length > 120) return { error: 'Title is too long (120 characters at most).' };
    value.title = t;
  }
  if (has('openings') || !partial) {
    const n = Number(body.openings);
    if (!Number.isInteger(n) || n < 1 || n > 10000) return { error: 'Openings must be a whole number from 1 to 10000.' };
    value.openings = n;
  }
  if (has('skills')) {
    if (!Array.isArray(body.skills) || body.skills.length > 30) return { error: 'Skills must be a list of at most 30.' };
    const skills = [];
    for (const s of body.skills) {
      const c = clean(s, 51);
      if (c === null) return { error: 'Each skill must be text.' };
      if (c.length > 50) return { error: 'A skill is too long (50 characters at most).' };
      if (c && !skills.some((x) => x.toLowerCase() === c.toLowerCase())) skills.push(c);
    }
    value.skills = skills;
  }
  if (has('experience')) {
    if (!EXPERIENCE.includes(body.experience)) return { error: `Experience must be one of: ${EXPERIENCE.filter(Boolean).join(', ')}.` };
    value.experience = body.experience;
  }
  if (has('location')) {
    const l = clean(body.location, 101);
    if (l === null || l.length > 100) return { error: 'Location must be text, 100 characters at most.' };
    value.location = l;
  }
  if (has('notes')) {
    const n = clean(body.notes, 2001);
    if (n === null || n.length > 2000) return { error: 'Notes must be text, 2000 characters at most.' };
    value.notes = n;
  }
  if (!partial && has('status')) {
    if (!STATUSES.includes(body.status)) return { error: `Status must be one of: ${STATUSES.join(', ')}.` };
    value.status = body.status;
  }
  if (partial && !Object.keys(value).length) return { error: 'Nothing to change.' };
  return { value };
};

const logOrFail = async (req, res, entry) => {
  if (await logCtAccess(req, entry)) return true;
  res.status(503).json({ msg: 'Could not record this action. Try again.' });
  return false;
};

const shape = (r) => ({
  _id: r._id, title: r.title, openings: r.openings, skills: r.skills || [], experience: r.experience || '',
  location: r.location || '', notes: r.notes || '', status: r.status, createdBy: r.createdBy, createdAt: r.createdAt, updatedAt: r.updatedAt,
});

// GET /api/ct/requirements?status=&page=&limit=
const list = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    if (status && !STATUSES.includes(status)) return res.status(400).json({ msg: 'Unknown status.' });
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const filter = status ? { status } : {};
    const [total, rows] = await Promise.all([
      CtRequirement.countDocuments(filter),
      CtRequirement.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ]);
    if (!(await logOrFail(req, res, { action: 'ct_requirement_view', description: `Viewed CT requirements (filters: ${filterNames(req.query).join(', ') || 'none'}; page ${page})` }))) return;
    res.set('Cache-Control', 'no-store');
    res.json({ total, page, limit, requirements: rows.map(shape) });
  } catch (e) {
    console.error('CT requirements list:', e.message);
    res.status(500).json({ msg: 'Could not load requirements' });
  }
};

// GET /api/ct/requirements/:id
const getOne = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    if (!OBJECT_ID.test(String(req.params.id))) return res.status(400).json({ msg: 'Bad id.' });
    const r = await CtRequirement.findById(req.params.id).lean();
    if (!r) return res.status(404).json({ msg: 'Requirement not found.' });
    if (!(await logOrFail(req, res, { action: 'ct_requirement_view', description: 'Opened one CT requirement' }))) return;
    res.set('Cache-Control', 'no-store');
    res.json({ requirement: shape(r) });
  } catch (e) {
    console.error('CT requirement get:', e.message);
    res.status(500).json({ msg: 'Could not load the requirement' });
  }
};

// POST /api/ct/requirements  (createdBy is always the signed-in person)
const create = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    const v = validateBody(req.body);
    if (v.error) return res.status(400).json({ msg: v.error });
    const doc = await CtRequirement.create({ ...v.value, createdBy: req.user.id });
    if (!(await logOrFail(req, res, { action: 'ct_requirement_change', description: 'Created a CT requirement' }))) return;
    res.status(201).json({ requirement: shape(doc.toObject ? doc.toObject() : doc) });
  } catch (e) {
    console.error('CT requirement create:', e.message);
    res.status(500).json({ msg: 'Could not save the requirement' });
  }
};

// PATCH /api/ct/requirements/:id  (title, openings, skills, experience, location, notes; status has its own route)
const update = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    if (!OBJECT_ID.test(String(req.params.id))) return res.status(400).json({ msg: 'Bad id.' });
    const v = validateBody(req.body, { partial: true });
    if (v.error) return res.status(400).json({ msg: v.error });
    const doc = await CtRequirement.findByIdAndUpdate(req.params.id, { $set: v.value }, { new: true, runValidators: true }).lean();
    if (!doc) return res.status(404).json({ msg: 'Requirement not found.' });
    if (!(await logOrFail(req, res, { action: 'ct_requirement_change', description: `Edited a CT requirement (fields: ${Object.keys(v.value).sort().join(', ')})` }))) return;
    res.json({ requirement: shape(doc) });
  } catch (e) {
    console.error('CT requirement update:', e.message);
    res.status(500).json({ msg: 'Could not save the requirement' });
  }
};

// PATCH /api/ct/requirements/:id/status  Body: { status }
const setStatus = async (req, res) => {
  try {
    const CtRequirement = require('../models/CtRequirement');
    if (!OBJECT_ID.test(String(req.params.id))) return res.status(400).json({ msg: 'Bad id.' });
    const status = req.body && req.body.status;
    if (!STATUSES.includes(status)) return res.status(400).json({ msg: `Status must be one of: ${STATUSES.join(', ')}.` });
    const doc = await CtRequirement.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true }).lean();
    if (!doc) return res.status(404).json({ msg: 'Requirement not found.' });
    if (!(await logOrFail(req, res, { action: 'ct_requirement_change', description: `Changed a CT requirement status to ${status}` }))) return;
    res.json({ requirement: shape(doc) });
  } catch (e) {
    console.error('CT requirement status:', e.message);
    res.status(500).json({ msg: 'Could not change the status' });
  }
};

module.exports = { list, getOne, create, update, setStatus, validateBody, STATUSES, EXPERIENCE };
