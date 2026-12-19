// CT resume match: finds job seeker profiles that fit a requirement (or typed criteria), scored and sorted.
// Not AI: a plain score from skills overlap, experience level and location. Gate: ct_requirement_manage.
// Read-only. No export. Every search is written to TeamActivityLog (criteria names only).
const { signedResume, escapeRegex } = require('./ctRecruitmentController');
const { logCtAccess } = require('../utils/ctAccessLog');

const EXPERIENCE = ['fresher', 'under_2_years', '2_to_5_years', 'over_5_years'];
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const CANDIDATE_CAP = 2000; // profiles read per search before scoring; keeps one search from reading the whole user base
const W = { skills: 70, experience: 15, location: 15 };
const OBJECT_ID = /^[a-f\d]{24}$/i;

const norm = (s) => String(s).trim().toLowerCase();
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Criteria from a query string or a requirement. Returns { error } or { criteria }.
const readCriteria = (src = {}) => {
  let skills = src.skills;
  if (typeof skills === 'string') skills = skills.split(',');
  if (skills !== undefined && !Array.isArray(skills)) return { error: 'Skills must be a comma-separated list.' };
  const seen = new Set();
  const list = [];
  for (const s of skills || []) {
    if (typeof s !== 'string') return { error: 'Each skill must be text.' };
    const t = s.trim().slice(0, 50);
    if (t && !seen.has(norm(t))) { seen.add(norm(t)); list.push(t); }
  }
  if (list.length > 30) return { error: 'At most 30 skills.' };
  const experience = text(src.experience, 20);
  if (experience && !EXPERIENCE.includes(experience)) return { error: 'Unknown experience level.' };
  const location = text(src.location, 100);
  if (!list.length && !experience && !location) return { error: 'Give at least one of skills, experience or location.' };
  return { criteria: { skills: list, experience, location } };
};

// Score 0 to 100. Skills: share of the wanted skills the person has (case-insensitive, repeats ignored).
const scoreUser = (user, c) => {
  let score = 0;
  const have = new Set((user.profile?.skills || []).filter((s) => typeof s === 'string').map(norm));
  if (c.skills.length) score += W.skills * (c.skills.filter((s) => have.has(norm(s))).length / c.skills.length);
  if (c.experience && user.profile?.experienceLevel === c.experience) score += W.experience;
  if (c.location && String(user.profile?.location || '').toLowerCase().includes(norm(c.location))) score += W.location;
  return Math.round(score * 10) / 10;
};

// A profile is a candidate when it meets at least one wanted thing; scoring then orders them.
const candidateFilter = (c, jobseekerRoleId) => {
  const or = [];
  if (c.skills.length) or.push({ 'profile.skills': { $in: c.skills.map((s) => new RegExp(`^\\s*${escapeRegex(s)}\\s*$`, 'i')) } });
  if (c.experience) or.push({ 'profile.experienceLevel': c.experience });
  if (c.location) or.push({ 'profile.location': { $regex: escapeRegex(c.location), $options: 'i' } });
  return { role: jobseekerRoleId, isDeleted: { $ne: true }, isAdminBlocked: { $ne: true }, $or: or };
};

const shapeMatch = (u, score) => ({
  _id: u._id,
  name: u.name || '',
  phone: u.profile?.phone || '',
  location: u.profile?.location || '',
  skills: u.profile?.skills || [],
  resumeLink: signedResume(u.profile?.resumeUrl),
  score,
});

// Pure: rank candidates. Equal scores keep a fixed order (name, then id) so pages never shuffle.
const rank = (users, c) => users
  .map((u) => ({ u, score: scoreUser(u, c) }))
  .filter((x) => x.score > 0)
  .sort((a, b) => b.score - a.score || String(a.u.name || '').localeCompare(String(b.u.name || '')) || String(a.u._id).localeCompare(String(b.u._id)));

const searchProfiles = async (criteria, { page, limit }) => {
  const User = require('../models/User');
  const Role = require('../models/Role');
  const role = await Role.findOne({ name: 'jobseeker' }).select('_id').lean();
  if (!role) throw new Error('role jobseeker not seeded');
  const users = await User.find(candidateFilter(criteria, role._id))
    .select('name profile.phone profile.location profile.skills profile.experienceLevel profile.resumeUrl')
    .limit(CANDIDATE_CAP).lean();
  const ranked = rank(users, criteria);
  return { total: ranked.length, rows: ranked.slice((page - 1) * limit, page * limit).map((x) => shapeMatch(x.u, x.score)) };
};

// GET /api/ct/match?skills=a,b&experience=fresher&location=pondy&page=&limit=   or   ?requirementId=<id>
const match = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    let source = req.query;
    const reqId = req.query.requirementId;
    if (reqId !== undefined) {
      if (typeof reqId !== 'string' || !OBJECT_ID.test(reqId)) return res.status(400).json({ msg: 'Bad requirement id.' });
      const CtRequirement = require('../models/CtRequirement');
      const r = await CtRequirement.findById(reqId).lean();
      if (!r) return res.status(404).json({ msg: 'Requirement not found.' });
      source = { skills: r.skills, experience: r.experience, location: r.location };
    }
    const read = readCriteria(source);
    if (read.error) return res.status(400).json({ msg: read.error });
    const out = await searchProfiles(read.criteria, { page, limit });
    const used = ['skills', 'experience', 'location'].filter((k) => (Array.isArray(read.criteria[k]) ? read.criteria[k].length : read.criteria[k]));
    const logged = await logCtAccess(req, {
      action: 'ct_match_search',
      description: `Searched resumes${reqId ? ' for a requirement' : ''} (criteria: ${used.join(', ')}; page ${page})`,
    });
    if (!logged) return res.status(503).json({ msg: 'Could not record this search. Try again.' });
    res.set('Cache-Control', 'no-store');
    res.json({ total: out.total, page, limit, matches: out.rows });
  } catch (e) {
    console.error('CT match:', e.message);
    res.status(500).json({ msg: 'Could not search profiles' });
  }
};

module.exports = { match, readCriteria, scoreUser, candidateFilter, rank, shapeMatch, searchProfiles, MAX_LIMIT, CANDIDATE_CAP };
