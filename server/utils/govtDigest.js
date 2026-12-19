// Daily government-jobs digest. Pure functions (no database), so the rules can be tested.
// Rule: a notice is listed only if its link is on an official site we watch (or a known railway/bank site), and every
// item ends with the fixed line. We never add our own apply link.
const sources = require('../config/govtSources');

const FIXED_LINE = 'Apply only on the official website.';
// Railways are in the brief but not yet in govtSources.js; these two are official. Add more only with Kamar.
const EXTRA_OFFICIAL = ['rrbchennai.gov.in', 'rrbcdg.gov.in', 'indianrailways.gov.in'];

const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const baseOf = (host) => host.split('.').slice(-3).join('.'); // e.g. tn.gov.in, py.gov.in, upsc.gov.in
const officialHosts = (list = sources) => {
  const set = new Set(EXTRA_OFFICIAL);
  for (const s of list) { const h = Array.isArray(s) ? hostOf(s[1]) : hostOf(s.url); if (h) set.add(h); }
  return [...set];
};
const isOfficial = (url, hosts = officialHosts()) => {
  let u; try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  const h = u.hostname.toLowerCase().replace(/^www\./, '');
  return hosts.some((o) => h === o || h.endsWith('.' + o) || (baseOf(h) === baseOf(o) && /\.gov\.in$|\.nic\.in$/.test(h)));
};

const clean = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
// notices: [{ title, url, kind, draft: { summary, lastDate, vacancies } }]
const buildDigest = (notices, { date = new Date(), hosts = officialHosts() } = {}) => {
  const items = []; const dropped = [];
  for (const n of notices || []) {
    if (!n || !isOfficial(n.url, hosts)) { dropped.push(n && n.url); continue; }
    const d = n.draft || {};
    items.push({
      title: clean(n.title, 160),
      summary: clean(d.summary, 240),
      vacancies: d.vacancies ? clean(d.vacancies, 40) : '',
      lastDate: d.lastDate ? clean(d.lastDate, 40) : 'Check the official notice',
      link: n.url,
      line: FIXED_LINE,
    });
  }
  const day = date.toISOString().slice(0, 10);
  const text = [`Government job alerts, ${day}`, ...items.map((i, k) => `${k + 1}. ${i.title}${i.vacancies ? ` (${i.vacancies} posts)` : ''}\n   ${i.summary ? i.summary + '\n   ' : ''}Last date: ${i.lastDate}\n   Official link: ${i.link}\n   ${i.line}`), items.length ? '' : 'No new official notices today.', FIXED_LINE].filter((x) => x !== '').join('\n');
  return { items, dropped, text };
};

module.exports = { FIXED_LINE, officialHosts, isOfficial, buildDigest };
