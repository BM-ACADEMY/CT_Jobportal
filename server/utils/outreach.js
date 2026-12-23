// Outreach agent rules (pure functions, no database). Companies only, from contacts that were PUBLISHED for hiring.
// Limits: two mails (day 0 and day 3), then stop. Every mail has a postal address and a one-click unsubscribe. No prices.
const crypto = require('crypto');
const DAY = 86400000;
const STEP_DAYS = [0, 3];
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const secret = (env = process.env) => env.DEMO_LINK_SECRET || env.JWT_SECRET || '';

const sign = (id, env = process.env) => crypto.createHmac('sha256', secret(env)).update(`outreach-off:${id}`).digest('hex').slice(0, 32);
const verify = (id, token, env = process.env) => {
  if (!secret(env) || !token) return false;
  const a = Buffer.from(sign(id, env)); const b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const unsubUrl = (id, env = process.env) => `${String(env.API_PUBLIC_URL || '').replace(/\/$/, '')}/api/public/outreach/unsubscribe?p=${id}&t=${sign(id, env)}`;

// Clean one imported row. Returns { ok, row } or { ok:false, why }. A public source link is required.
const cleanProspect = (r = {}) => {
  const email = String(r.email || '').trim().toLowerCase();
  const sourceUrl = String(r.sourceUrl || '').trim();
  if (!EMAIL.test(email) || email.length > 160) return { ok: false, why: 'bad_email' };
  if (!/^https?:\/\/[^\s]+$/i.test(sourceUrl)) return { ok: false, why: 'no_source_link' };
  if (/^(noreply|no-reply|donotreply)@/.test(email)) return { ok: false, why: 'no_reply_address' };
  return { ok: true, row: { email, sourceUrl: sourceUrl.slice(0, 300), company: String(r.company || '').trim().slice(0, 120), contactName: String(r.contactName || '').trim().slice(0, 80) } };
};

const stepDue = (p, now = new Date()) => {
  if (!p || p.stopped) return -1;
  if (p.step < 0) return 0;
  const next = p.step + 1;
  if (next >= STEP_DAYS.length) return -1;
  return now.getTime() - new Date(p.firstAt).getTime() >= STEP_DAYS[next] * DAY ? next : -1;
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COPY = [
  (c) => [`Hiring at ${c}? Post your first job free`, `We saw ${c} is hiring. Velaivaaipu is a job portal for Tamil Nadu where you can post a job free and get applicants from local candidates. A free demo takes 20 minutes: reply to this mail and we will set it up.`],
  (c) => [`Quick follow-up: free job post for ${c}`, 'Just a short note in case the last mail was missed. You can post one job free and see the applicants yourself. Reply for a free demo anytime.'],
];
const buildMail = (step, p = {}, env = process.env) => {
  const company = String(p.company || '').trim() || 'your company';
  const [subject, line] = COPY[Math.min(Math.max(step, 0), COPY.length - 1)](company);
  const site = String(env.FRONTEND_URL || 'https://velaivaaipu.in').replace(/\/$/, '');
  const entity = env.FOOTER_ENTITY || 'Afra Ventures Private Limited'; const address = env.FOOTER_ADDRESS || '78 Lenin St, Kosapalayam, Puducherry 605013';
  const unsub = p._id ? unsubUrl(p._id, env) : '';
  const hi = String(p.contactName || '').split(/\s+/)[0].slice(0, 40) || 'there';
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#1e293b"><p>Hi ${esc(hi)},</p><p>${esc(line)}</p><p><a href="${esc(site)}" style="background:#10b981;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">Post a job free</a></p><p style="color:#94a3b8;font-size:11px;line-height:1.5">${esc(entity)}, ${esc(address)}<br/>You got this because your hiring contact is listed publicly. ${unsub ? `<a href="${esc(unsub)}" style="color:#94a3b8">Unsubscribe</a>` : ''}</p></div>`;
  return { subject, html, unsub };
};
// Shared by the admin import and the Afra OS intake: clean, save, report. `by` says who added them.
const importMany = async (list, by, Model = require('../models/OutreachProspect'), approval = null) => {
  let added = 0; const skipped = [];
  for (const r of (Array.isArray(list) ? list : []).slice(0, 200)) {
    const c = cleanProspect(r); if (!c.ok) { skipped.push({ email: String((r && r.email) || ''), why: c.why }); continue; }
    try { await Model.create({ ...c.row, addedBy: String(by || '').slice(0, 80), ...(approval ? { approvedBy: 'allianceos', batchId: approval } : {}) }); added += 1; }
    catch (e) { if (e.code === 11000) skipped.push({ email: c.row.email, why: 'already_added' }); else throw e; }
  }
  return { added, skipped };
};
// VV-5: the intake marks contacts as AllianceOS-approved only when the body says via=allianceos and carries a batch id. Anything else is stored but never sent.
const approvalOf = (body) => (body && body.via === 'allianceos' && /^[\w.-]{3,60}$/.test(String(body.batchId || '')) ? String(body.batchId) : null);
const keyOk = (given, env = process.env) => { const k = env.OUTREACH_INTAKE_KEY || ''; if (k.length < 24 || !given) return false; const a = Buffer.from(k); const b = Buffer.from(String(given)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
module.exports = { approvalOf, importMany, keyOk, STEP_DAYS, sign, verify, unsubUrl, cleanProspect, stepDue, buildMail };
