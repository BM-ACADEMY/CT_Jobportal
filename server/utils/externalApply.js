// Jobs found on the web: the candidate applies on the employer's own site, not inside Velaivaaipu.
// Only an admin can create these (controllers/externalJobController.js). Recruiters can never set the link.
const BAD_HOST = /^(localhost|.*\.local|.*\.internal)$/i;
const SHORTENERS = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rb\.gy|is\.gd|ow\.ly|wa\.me|t\.me)$/i;

const cleanApplyUrl = (raw) => {
  const s = String(raw ?? '').trim();
  if (!s) return { error: 'Paste the link where candidates should apply.' };
  if (s.length > 500) return { error: 'That link is too long.' };
  let u;
  try { u = new URL(s); } catch { return { error: 'That does not look like a web link. It should start with https://' }; }
  if (u.protocol !== 'https:') return { error: 'The apply link must start with https://' };
  if (u.username || u.password) return { error: 'The link must not contain a login.' };
  const host = u.hostname.toLowerCase();
  if (BAD_HOST.test(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host) || !host.includes('.')) return { error: 'Use the employer\'s real website link.' };
  if (SHORTENERS.test(host)) return { error: 'Short links are not allowed. Paste the full employer link.' };
  return { url: u.toString() };
};

const cleanExternalApply = ({ url, employerName, sourceName } = {}) => {
  const link = cleanApplyUrl(url);
  if (link.error) return { error: link.error };
  const employer = String(employerName ?? '').trim().slice(0, 120);
  if (employer.length < 2) return { error: 'Write the real employer\'s name.' };
  const source = String(sourceName ?? '').trim().slice(0, 80);
  return { data: { url: link.url, employerName: employer, sourceName: source, clicks: 0 } };
};

// "Last date" from the form (YYYY-MM-DD). The job stays live through the end of that day in India (23:59:59 IST),
// then the hourly expiry job closes it. Empty means 30 days from now, including when a draft's date is cleared.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MAX_DAYS_AHEAD = 365;
const lastDateToValidThrough = (raw, now = new Date()) => {
  const s = String(raw ?? '').trim();
  if (!s) return { date: new Date(now.getTime() + 30 * 86400000) };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return { error: 'Write the last date as day, month and year.' };
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return { error: 'That date does not exist.' };
  const date = new Date(Date.UTC(y, mo - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS); // end of that day, India time
  if (date.getTime() <= now.getTime()) return { error: 'The last date has already passed.' };
  if (date.getTime() - now.getTime() > MAX_DAYS_AHEAD * 86400000) return { error: 'The last date is more than a year away. Check it.' };
  return { date };
};

const isExternal = (job) => !!(job && job.externalApply && job.externalApply.url);

module.exports = { cleanApplyUrl, cleanExternalApply, isExternal, lastDateToValidThrough };
