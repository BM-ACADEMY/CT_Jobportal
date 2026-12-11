// Public "Government jobs" list. It shows only jobs an admin already approved and posted from an official notice
// (the admin taps "Post as job" on /admin/govt-jobs, which makes a normal web job named after the watched page).
// So this page never shows anything the main Jobs page would hide.
const PAGE_SIZE = 20;

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reads the visitor's filters. Anything odd is ignored, never passed to the database as is.
const cleanFilters = (query = {}) => {
  const q = String(query.q ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const dept = String(query.dept ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const page = Math.min(50, Math.max(1, parseInt(query.page, 10) || 1));
  return { q, dept, page };
};

// sourceNames: names of the watched government pages. Returns the extra Mongo conditions for the Job list.
const buildConditions = ({ q, dept }, sourceNames) => {
  const names = Array.isArray(sourceNames) ? sourceNames.filter(Boolean) : [];
  const wanted = dept ? names.filter((n) => n === dept) : names; // a department must be a real watched page
  const and = [{ 'externalApply.sourceName': { $in: wanted } }];
  if (q) {
    const re = new RegExp(escapeRe(q), 'i');
    and.push({ $or: [{ title: re }, { location: re }, { 'externalApply.employerName': re }] });
  }
  return and;
};

const shapeJob = (j) => ({
  id: j._id,
  title: j.title,
  department: j.externalApply?.employerName || j.externalApply?.sourceName || '',
  source: j.externalApply?.sourceName || '',
  location: j.location || '',
  vacancies: j.vacancies || 0,
  lastDate: j.validThrough || null,
  postedAt: j.createdAt,
  summary: String(j.description || '').replace(/\s+/g, ' ').trim().slice(0, 220),
});

module.exports = { PAGE_SIZE, cleanFilters, buildConditions, shapeJob, escapeRe };
