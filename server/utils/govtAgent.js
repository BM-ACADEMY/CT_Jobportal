// Government jobs agent. After the 08:00 watcher finds notices, this (1) sorts them into recruitment notices and noise
// (results, interview schedules, call letters, old lists) and (2) prepares a draft job from each recruitment notice page.
// It only prepares drafts. Nothing is posted until an admin taps "Post as job". Pure rules here; the cron does the fetching.
const KINDS = [
  ['result', /\b(result|results|merit list|selected candidates|selection list|provisionally selected|marks|score|scores|answer key|cut.?off)\b/i],
  ['schedule', /\b(interview schedule|schedule of|time ?table|exam date|examination date|centre|center|hall ticket|admit card|call letter|document verification|uploading documents|training)\b/i],
  ['login', /\b(login|portal|audit report|annual report|rti)\b/i],
  ['recruitment', /\b(recruitment|advertisement|apply online|applications? (are )?invited|notification|vacanc|walk.?in|engagement of|invited for|posts?)\b/i],
];
// Old dated lists ("Dated: 21.09.2022", "as on June 2023") are history, not openings.
const OLD_YEAR = (t) => { const m = String(t).match(/\b(20\d{2})\b/g); return m ? Math.max(...m.map(Number)) : null; };

const classifyTitle = (title, now = new Date()) => {
  const t = String(title || '');
  for (const [kind, re] of KINDS) if (re.test(t)) {
    if (kind === 'recruitment') {
      const y = OLD_YEAR(t);
      if (y && y < now.getFullYear() - 1) return 'old';
    }
    return kind;
  }
  return 'other';
};

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const iso = (y, m, d) => { const dt = new Date(Date.UTC(y, m, d)); return dt.getUTCMonth() === m && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : ''; };
const dateNear = (text, re) => {
  const m = re.exec(text);
  if (!m) return '';
  const win = text.slice(m.index, m.index + 160);
  const a = win.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
  if (a) return iso(+a[3], +a[2] - 1, +a[1]);
  const b = win.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/);
  if (b && MONTHS[b[2].toLowerCase()] !== undefined) return iso(+b[3], MONTHS[b[2].toLowerCase()], +b[1]);
  return '';
};

// text: the notice page as plain text. Returns only what is clearly there; blanks are better than guesses.
const extractDraft = (text, title = '') => {
  const t = String(text || '').replace(/\s+/g, ' ');
  const lastDate = dateNear(t, /(last date|closing date|on or before|last day)/i);
  const v = t.match(/(\d{1,5})\s*(?:vacanc|posts?\b)/i) || t.match(/(?:vacanc\w*|posts?)\s*[:\-]?\s*(\d{1,5})\b/i);
  const vacancies = v ? Math.min(99999, Number(v[1])) : 0;
  const q = t.match(/(?:qualification|eligibility)\s*[:\-]?\s*([^;]{10,200})/i);
  const qualification = q ? q[1].split(/\.\s/)[0].replace(/\.$/, '').trim().slice(0, 160) : '';
  const parts = [];
  if (vacancies) parts.push(`${vacancies} post${vacancies === 1 ? '' : 's'}`);
  if (qualification) parts.push(`Qualification: ${qualification}`);
  if (lastDate) parts.push(`Last date: ${lastDate}`);
  return { title: String(title).slice(0, 200), lastDate, vacancies, qualification, summary: parts.join('. ') };
};

const mergeAi = (draft, aiText) => {
  try {
    const m = String(aiText || '').match(/\{[\s\S]*\}/);
    const j = JSON.parse(m ? m[0] : aiText);
    const s = String(j.summary || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    return s ? { ...draft, aiSummary: s } : draft;
  } catch { return draft; }
};

module.exports = { classifyTitle, extractDraft, mergeAi };
