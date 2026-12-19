// CT Recruitment: read-only view of ALL applications for staff (Telecaller) and admin.
// Gate: routes/ctRoutes.js (ct_recruitment_view). No export, no company filter (CT is our own manpower brand).
const { dayStart } = require('./adminApplicationsController');
const { toUploadPath, signUploadPath } = require('../utils/signedUploads');
const { logCtAccess, filterNames } = require('../utils/ctAccessLog');

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 25;
const STATUSES = ['pending', 'reviewed', 'shortlisted', 'rejected', 'accepted', 'withdrawn', 'completed'];
const SORTS = { appliedAt: 'createdAt', name: 'applicant.name', status: 'status', jobTitle: 'job.title' };

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const text = (v, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const intIn = (v, def, min, max) => Math.min(Math.max(parseInt(v, 10) || def, min), max);

// A resume is only ever returned as a short-lived signed link. Anything that is not an uploaded file gives null.
const signedResume = (url) => {
  const p = toUploadPath(url);
  return p ? signUploadPath(p) : null;
};

// Builds the aggregation from the query. Pure, so it can be tested without a database.
// Returns { error } for a bad query, else { pipeline, page, limit }.
const buildQuery = (q = {}, userCollection = 'users', jobCollection = 'jobs') => {
  const status = text(q.status, 20);
  if (status && !STATUSES.includes(status)) return { error: 'Unknown status.' };
  const from = q.from ? dayStart(text(q.from, 10)) : null;
  const to = q.to ? dayStart(text(q.to, 10)) : null;
  if ((q.from && !from) || (q.to && !to)) return { error: 'Dates must be YYYY-MM-DD.' };
  if (from && to && from > to) return { error: 'The from date is after the to date.' };

  const page = intIn(q.page, 1, 1, 10000);
  const limit = intIn(q.limit, DEFAULT_LIMIT, 1, MAX_LIMIT);
  const sortField = SORTS[q.sort] || SORTS.appliedAt;
  const dir = String(q.dir).toLowerCase() === 'asc' ? 1 : -1;

  const first = {};
  if (status) first.status = status;
  if (from || to) {
    first.createdAt = {};
    if (from) first.createdAt.$gte = from;
    if (to) first.createdAt.$lt = new Date(to.getTime() + 24 * 60 * 60 * 1000);
  }

  const after = { 'applicant.isDeleted': { $ne: true } };
  const jobTitle = text(q.jobTitle);
  if (jobTitle) after['job.title'] = { $regex: escapeRegex(jobTitle), $options: 'i' };
  const location = text(q.location);
  if (location) after['applicant.profile.location'] = { $regex: escapeRegex(location), $options: 'i' };
  const search = text(q.search);
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    after.$or = [{ 'applicant.name': rx }, { 'applicant.profile.phone': rx }];
  }

  const pipeline = [
    { $match: first },
    { $lookup: { from: userCollection, localField: 'applicant', foreignField: '_id', as: 'applicant' } },
    { $unwind: '$applicant' },
    { $lookup: { from: jobCollection, localField: 'job', foreignField: '_id', as: 'job' } },
    { $unwind: { path: '$job', preserveNullAndEmptyArrays: true } },
    { $match: after },
    { $sort: { [sortField]: dir, _id: -1 } },
    {
      $facet: {
        total: [{ $count: 'n' }],
        rows: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $project: {
              createdAt: 1, status: 1,
              'applicant.name': 1, 'applicant.email': 1, 'applicant.profile.phone': 1, 'applicant.profile.resumeUrl': 1,
              'job.title': 1,
            },
          },
        ],
      },
    },
  ];
  return { pipeline, page, limit };
};

const shapeRow = (a) => ({
  _id: a._id,
  name: a.applicant?.name || '',
  phone: a.applicant?.profile?.phone || '',
  email: a.applicant?.email || '',
  jobTitle: a.job?.title || '',
  appliedAt: a.createdAt,
  status: a.status,
  resumeLink: signedResume(a.applicant?.profile?.resumeUrl),
});

// GET /api/ct/applications
const listApplications = async (req, res) => {
  try {
    const Application = require('../models/Application');
    const User = require('../models/User');
    const Job = require('../models/Job');
    const built = buildQuery(req.query, User.collection?.name, Job.collection?.name);
    if (built.error) return res.status(400).json({ msg: built.error });
    const [out] = await Application.aggregate(built.pipeline);
    const logged = await logCtAccess(req, {
      action: 'ct_applications_view',
      description: `Viewed CT applications list (filters: ${filterNames(req.query).join(', ') || 'none'}; page ${built.page})`,
    });
    if (!logged) return res.status(503).json({ msg: 'Could not record this view. Try again.' });
    res.set('Cache-Control', 'no-store');
    res.json({
      total: out?.total?.[0]?.n || 0,
      page: built.page,
      limit: built.limit,
      applications: (out?.rows || []).map(shapeRow),
    });
  } catch (e) {
    console.error('CT applications:', e.message);
    res.status(500).json({ msg: 'Could not load applications' });
  }
};

// GET /api/ct/applications/:id/resume  -> a fresh signed link (the one in the list expires after a few minutes). Logged.
const resumeLink = async (req, res) => {
  try {
    const Application = require('../models/Application');
    if (!/^[a-f\d]{24}$/i.test(String(req.params.id))) return res.status(400).json({ msg: 'Bad id.' });
    const app = await Application.findById(req.params.id).select('applicant').populate('applicant', 'isDeleted profile.resumeUrl').lean();
    if (!app || !app.applicant || app.applicant.isDeleted) return res.status(404).json({ msg: 'Not found.' });
    const link = signedResume(app.applicant.profile?.resumeUrl);
    if (!link) return res.status(404).json({ msg: 'No resume on file.' });
    const logged = await logCtAccess(req, { action: 'ct_resume_view', description: 'Opened a resume from CT applications' });
    if (!logged) return res.status(503).json({ msg: 'Could not record this view. Try again.' });
    res.set('Cache-Control', 'no-store');
    res.json({ url: link });
  } catch (e) {
    console.error('CT resume link:', e.message);
    res.status(500).json({ msg: 'Could not open the resume' });
  }
};

module.exports = { listApplications, resumeLink, buildQuery, shapeRow, signedResume, escapeRegex, MAX_LIMIT, STATUSES };
