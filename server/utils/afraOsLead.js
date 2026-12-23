// Sends one lead to Afra OS (Kamar's CRM) with brand, source and status. Used by every Velaivaaipu agent.
// Off until AFRA_OS_URL and AFRA_OS_KEY are set in the server environment (never in code or docs).
// Never throws: a CRM problem must not break a signup or an agent run.
// ASSUMPTION: Afra OS accepts POST {brand, source, status, name, email, phone, note, externalId} with a Bearer key.
// Snega: check the real endpoint with Kamar and adjust `buildBody` only.
const BRAND = 'Velaivaaipu';
const STATUSES = ['new', 'replied', 'demo_booked', 'trial', 'converted', 'lost'];
const SOURCES = ['college-enquiry', 'govt-alert', 'instagram', 'whatsapp-channel', 'campus-trial', 'autopilot', 'outreach', 'website',
  'whatsapp-inbox', 'support-ticket', 'help-request', 'company-join', 'stall-booking', 'drive-registration', 'college-waiting',
  'signup-company', 'signup-recruiter', 'signup-college'];

const enabled = (env = process.env) => !!(env.AFRA_OS_URL && env.AFRA_OS_KEY);
const clean = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);

const buildBody = (lead) => ({
  brand: BRAND,
  source: SOURCES.includes(lead.source) ? lead.source : 'website',
  status: STATUSES.includes(lead.status) ? lead.status : 'new',
  name: clean(lead.name, 120),
  email: clean(lead.email, 160).toLowerCase(),
  phone: clean(lead.phone, 20),
  note: clean(lead.note, 500),
  externalId: clean(lead.externalId || `${lead.source || 'website'}:${(lead.email || lead.phone || '').toLowerCase()}`, 200),
});

// One person, one lead per status: the same email or the same phone (last 10 digits) is never sent twice for the same status.
const dedupeKeys = (body) => { const p = String(body.phone || '').replace(/\D/g, '').slice(-10); return [body.email && `e:${body.email}`, p.length === 10 && `p:${p}`].filter(Boolean); };
const defaultStore = () => {
  const mongoose = require('mongoose');
  if (mongoose.connection.readyState !== 1) return null; // no database (tests, scripts): no dedupe
  const M = require('../models/AfraOsSent');
  return { seen: (keys, status) => M.exists({ keys: { $in: keys }, status }), mark: (keys, status, source) => M.create({ keys, status, source }) };
};

const logLead = async (lead, { env = process.env, fetchImpl = globalThis.fetch, store } = {}) => {
  if (!enabled(env)) return { skipped: 'off' };
  const body = buildBody(lead || {});
  if (!body.email && !body.phone) return { skipped: 'no_contact' };
  const st = store === undefined ? defaultStore() : store;
  const keys = dedupeKeys(body);
  try {
    if (st && keys.length && await st.seen(keys, body.status)) return { skipped: 'duplicate' };
    const res = await fetchImpl(env.AFRA_OS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AFRA_OS_KEY}` }, body: JSON.stringify(body) });
    if (res.ok) { require('./agentEvents').record('autopilot', 'lead_logged', body.source); if (st && keys.length) await st.mark(keys, body.status, body.source).catch(() => {}); }
    return res.ok ? { ok: true } : { ok: false, status: res.status };
  } catch (e) { console.error('[AfraOS] lead not sent:', e.message); return { ok: false, error: e.message }; }
};

module.exports = { dedupeKeys, BRAND, STATUSES, SOURCES, enabled, buildBody, logLead };
