// Daily post templates: one Instagram caption and one WhatsApp Channel update from the day's new jobs.
// Text only. The image look is for the developers and Kamar's approval. Pure functions.
const { jobUrl } = require('./seoPages');
const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

const salaryText = (s) => {
  if (!s || s.isRangeHidden || !s.min) return 'Discuss at interview';
  const unit = ({ year: 'year', month: 'month', day: 'day', hour: 'hour' })[s.unit] || 'year';
  return `Rs ${Number(s.min).toLocaleString('en-IN')}${s.max && s.max !== s.min ? ` to ${Number(s.max).toLocaleString('en-IN')}` : ''} a ${unit}`;
};
// Only live, verified, reviewed-clean jobs from the last 24 hours; no fee jobs; no duplicates.
const pickJobs = (jobs, { max = 8, now = new Date() } = {}) => {
  const seen = new Set(); const out = [];
  for (const j of jobs || []) {
    if (!j || j.status !== 'active' || j.closed) continue;
    if (j.autopilot && j.autopilot.decision === 'flag') continue;
    if (!(j.company && j.company.is_verified === true)) continue;
    if (j.validThrough && new Date(j.validThrough) < now) continue;
    const key = `${clean(j.title, 80).toLowerCase()}|${String(j.company && (j.company._id || j.company.name))}`;
    if (seen.has(key)) continue; seen.add(key); out.push(j);
    if (out.length >= max) break;
  }
  return out;
};
const link = (j) => jobUrl(j);
const cityTag = (c) => '#' + clean(c, 30).replace(/[^A-Za-z0-9]/g, '') + 'Jobs';

const instagramCaption = (j) => [
  `${clean(j.title, 80)} at ${clean(j.company && j.company.name, 60)}, ${clean(j.location || 'Tamil Nadu', 40)}`,
  `Salary: ${salaryText(j.salary)} | Openings: ${j.vacancies || 1}`,
  j.walkIn && j.walkIn.date ? `Walk-in: ${new Date(j.walkIn.date).toISOString().slice(0, 10)}` : '',
  'Apply free on Velaivaaipu. Link in bio: velaivaaipu.in/jobs',
  `${cityTag(j.location || 'TamilNadu')} #TamilNaduJobs #Velaivaaipu #FresherJobs`,
].filter(Boolean).join('\n');

const channelText = (jobs, date = new Date()) => {
  const day = date.toISOString().slice(0, 10);
  return [`Today's new jobs on Velaivaaipu (${day})`, ...jobs.map((j, i) => `${i + 1}. ${clean(j.title, 80)}, ${clean(j.company && j.company.name, 60)}, ${clean(j.location || 'Tamil Nadu', 40)}, ${salaryText(j.salary)}\n   Apply: ${link(j)}`), 'All jobs: velaivaaipu.in/jobs', 'Apply free. Never pay anyone to get a job.'].join('\n');
};
module.exports = { pickJobs, instagramCaption, channelText, salaryText, link };
