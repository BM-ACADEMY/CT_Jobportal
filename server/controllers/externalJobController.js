const Job = require('../models/Job');
const Company = require('../models/Company');
const User = require('../models/User');
const { cleanExternalApply, isExternal, lastDateToValidThrough } = require('../utils/externalApply');
const { cleanSalary } = require('../utils/jobFacets');
const { jobScamFlags } = require('../utils/jobScamFlags');
const { vagueLocation, VAGUE_LOCATION_MESSAGE } = require('../utils/jobLocation');

// The company the job sits under: EXTERNAL_JOBS_COMPANY_ID, else the admin's own company, else "Afra Ventures".
const hostCompany = async (adminId) => {
  if (process.env.EXTERNAL_JOBS_COMPANY_ID) return Company.findById(process.env.EXTERNAL_JOBS_COMPANY_ID).select('_id');
  const admin = await User.findById(adminId).select('company');
  if (admin?.company) return { _id: admin.company };
  return Company.findOne({ name: /^afra ventures$/i }).select('_id');
};

// Checks and cleans the form fields. Used when saving a draft, editing it and publishing it, so a job can never go live
// with something the draft step did not check.
const readFields = (b, now = new Date()) => {
  const ext = cleanExternalApply({ url: b.applyUrl, employerName: b.employerName, sourceName: b.sourceName });
  if (ext.error) return { error: ext.error };
  const title = String(b.title || '').trim();
  const description = String(b.description || '').trim();
  if (title.length < 3) return { error: 'Job title is required.' };
  if (description.length < 30) return { error: 'Write a short description in your own words (at least 30 characters).' };
  if (vagueLocation(b.location, b.workMode)) return { error: VAGUE_LOCATION_MESSAGE };
  const last = lastDateToValidThrough(b.lastDate, now);
  if (last.error) return { error: last.error };
  return {
    data: {
      title, description, location: String(b.location || '').trim(),
      jobType: b.jobType || 'Full-time', workMode: b.workMode || 'On-site',
      vacancies: Number(b.vacancies) > 0 ? Number(b.vacancies) : 1,
      salary: cleanSalary(b.salary), externalApply: ext.data,
      scamFlags: jobScamFlags({ title, description }),
      ...(last.date ? { validThrough: last.date } : {})
    }
  };
};

const isId = (v) => /^[0-9a-fA-F]{24}$/.test(String(v || ''));

// POST /api/admin/external-jobs (admin only)
// With { draft: true } the job is saved as a private draft (not shown to job seekers) and must be published in a second step.
// Without it the job goes live at once (kept for the old form and for scripts).
const createExternalJob = async (req, res) => {
  try {
    const b = req.body || {};
    const f = readFields(b);
    if (f.error) return res.status(400).json({ msg: f.error });
    const company = await hostCompany(req.user.id);
    if (!company) return res.status(400).json({ msg: 'No company to post under. Ask Sneha to set EXTERNAL_JOBS_COMPANY_ID.' });
    const draft = b.draft === true;
    const job = await Job.create({
      ...f.data, status: draft ? 'draft' : 'active', postedAs: 'company',
      company: company._id, recruiter: req.user.id
    });
    res.status(201).json({ msg: draft ? 'Draft saved. Check it, then publish.' : 'Job posted. Candidates will apply on the employer\'s site.', job });
  } catch (err) {
    console.error('Create external job error:', err.message);
    res.status(500).json({ msg: 'Could not post the job.' });
  }
};

// PATCH /api/admin/external-jobs/:id (admin only): change a draft. Live jobs are not edited here.
const updateExternalDraft = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ msg: 'Job not found.' });
    const job = await Job.findOne({ _id: req.params.id, 'externalApply.url': { $exists: true, $ne: '' } });
    if (!job) return res.status(404).json({ msg: 'Job not found.' });
    if (job.status !== 'draft') return res.status(409).json({ msg: 'Only a draft can be edited here.' });
    const f = readFields(req.body || {});
    if (f.error) return res.status(400).json({ msg: f.error });
    Object.assign(job, f.data);
    await job.save();
    res.json({ msg: 'Draft updated.', job });
  } catch (err) {
    console.error('Update external draft error:', err.message);
    res.status(500).json({ msg: 'Could not save the draft.' });
  }
};

// POST /api/admin/external-jobs/:id/publish (admin only): the confirm step. Checks the draft again, then makes it live.
const publishExternalJob = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ msg: 'Job not found.' });
    const job = await Job.findOne({ _id: req.params.id, 'externalApply.url': { $exists: true, $ne: '' } });
    if (!job) return res.status(404).json({ msg: 'Job not found.' });
    if (job.status !== 'draft') return res.status(409).json({ msg: 'This job is not a draft.' });
    const f = readFields({
      title: job.title, description: job.description, location: job.location, jobType: job.jobType, workMode: job.workMode,
      vacancies: job.vacancies, applyUrl: job.externalApply.url, employerName: job.externalApply.employerName, sourceName: job.externalApply.sourceName
    });
    if (f.error) return res.status(400).json({ msg: f.error });
    if (!job.location) return res.status(400).json({ msg: 'Write the city before publishing.' });
    if (job.validThrough && new Date(job.validThrough).getTime() <= Date.now()) return res.status(400).json({ msg: 'The last date has passed. Change it before publishing.' });
    job.scamFlags = f.data.scamFlags;
    job.status = 'active';
    await job.save();
    res.json({ msg: 'Published. Candidates will apply on the employer\'s site.', job });
  } catch (err) {
    console.error('Publish external job error:', err.message);
    res.status(500).json({ msg: 'Could not publish the job.' });
  }
};

// DELETE /api/admin/external-jobs/:id (admin only): removes a draft that was never published.
const deleteExternalDraft = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(400).json({ msg: 'Job not found.' });
    const r = await Job.deleteOne({ _id: req.params.id, status: 'draft', 'externalApply.url': { $exists: true, $ne: '' } });
    if (!r.deletedCount) return res.status(404).json({ msg: 'No draft found. Live jobs are closed from Admin > Jobs.' });
    res.json({ msg: 'Draft deleted.' });
  } catch (err) { res.status(500).json({ msg: 'Could not delete the draft.' }); }
};

// GET /api/admin/external-jobs (admin only): list with click counts
const listExternalJobs = async (req, res) => {
  try {
    const jobs = await Job.find({ 'externalApply.url': { $exists: true, $ne: '' } })
      .select('title description location jobType workMode vacancies status createdAt validThrough externalApply hiddenFromPublic').sort({ createdAt: -1 }).limit(200).lean();
    res.json({ jobs });
  } catch (err) { res.status(500).json({ msg: 'Could not load the list.' }); }
};

// POST /api/jobs/:id/apply-click (public, fire and forget): counts a click on "Apply on company site"
const countExternalClick = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(String(req.params.id || ''))) return res.status(204).end();
    await Job.updateOne({ _id: req.params.id, status: 'active', 'externalApply.url': { $exists: true } }, { $inc: { 'externalApply.clicks': 1 } });
    res.status(204).end();
  } catch { res.status(204).end(); }
};

module.exports = { createExternalJob, updateExternalDraft, publishExternalJob, deleteExternalDraft, listExternalJobs, countExternalClick, isExternal };
