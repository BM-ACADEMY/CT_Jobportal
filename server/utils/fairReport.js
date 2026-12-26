// Post-fair report: what the fair achieved, in numbers we really have. Pure and easy to test.
// "Going" counts signed-in job seekers who tapped "I am going"; "checked in" is people an admin checked in on the day.
// Interviews and offers are not tracked by the site, so the admin types them in after talking to the organiser. Never guessed.
const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const int = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 && n <= 100000 ? n : null; };

const cleanOutcome = (body = {}) => {
  const out = {};
  for (const k of ['interviews', 'offers']) {
    if (body[k] === undefined) continue;
    if (body[k] === '' || body[k] === null) { out[k] = null; continue; }
    const n = int(body[k]);
    if (n === null) return { error: `${k === 'offers' ? 'Offers' : 'Interviews'} should be a whole number.` };
    out[k] = n;
  }
  if (body.note !== undefined) out.note = String(body.note ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (out.interviews != null && out.offers != null && out.offers > out.interviews) return { error: 'Offers cannot be more than interviews.' };
  return { data: out };
};

const buildReport = (fair, c = {}) => {
  const going = c.going || 0; const checkedIn = c.checkedIn || 0;
  const o = fair.outcome || {};
  return {
    title: fair.title, organiser: fair.organiserName || '', date: fair.date, endDate: fair.endDate || null,
    venue: [fair.venue?.name, fair.venue?.city].filter(Boolean).join(', '),
    going, checkedIn,
    stalls: { requested: c.stallsRequested || 0, approved: c.stallsApproved || 0, checkedIn: c.stallsCheckedIn || 0 },
    interviews: o.interviews ?? null, offers: o.offers ?? null, note: o.note || '',
    sentAt: o.reportSentAt || null,
  };
};

const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const row = (label, value) => `<tr><td style="padding:6px 12px 6px 0;color:#475569;">${esc(label)}</td><td style="padding:6px 0;font-weight:700;color:#0f172a;">${esc(value)}</td></tr>`;

// The email body (inner HTML). The caller wraps it in the standard email template.
const reportHtml = (r) => {
  const rows = [
    row('Date', r.endDate && +new Date(r.endDate) !== +new Date(r.date) ? `${fmtDate(r.date)} to ${fmtDate(r.endDate)}` : fmtDate(r.date)),
    r.venue && row('Venue', r.venue),
    row('Job seekers who said they are going', r.going),
    row('Job seekers checked in on the day', r.checkedIn),
    (r.stalls.approved || r.stalls.requested) && row('Company stalls (approved / checked in)', `${r.stalls.approved} / ${r.stalls.checkedIn}`),
    r.interviews != null && row('Interviews held', r.interviews),
    r.offers != null && row('Offers made', r.offers),
  ].filter(Boolean).join('');
  return `
    <p>Thank you for running <strong>${esc(r.title)}</strong>. Here is how it went:</p>
    <table style="border-collapse:collapse;font-size:14px;">${rows}</table>
    ${r.note ? `<p>${esc(r.note)}</p>` : ''}
    <p>We would love a line of feedback about the fair, and we can help you plan the next one. Just reply to this email.</p>`;
};

const okEmail = (e) => /^\S+@\S+\.\S+$/.test(String(e || '').trim()) && String(e).length <= 120;

module.exports = { cleanOutcome, buildReport, reportHtml, okEmail };
