// Sends one lead to Afra OS (Kamar's CRM) with brand, source and status. Used by every Velaivaaipu agent.
// Off until AFRA_OS_URL and AFRA_OS_KEY are set in the server environment (never in code or docs).
// Never throws: a CRM problem must not break a signup or an agent run.
// ASSUMPTION: Afra OS accepts POST {brand, source, status, name, email, phone, note, externalId} with a Bearer key.
// Snega: check the real endpoint with Kamar and adjust `buildBody` only.
const BRAND = 'Velaivaaipu';
const STATUSES = ['new', 'replied', 'demo_booked', 'trial', 'converted', 'lost'];
const SOURCES = ['college-enquiry', 'govt-alert', 'instagram', 'whatsapp-channel', 'campus-trial', 'autopilot', 'outreach', 'website'];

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

const logLead = async (lead, { env = process.env, fetchImpl = globalThis.fetch } = {}) => {
  if (!enabled(env)) return { skipped: 'off' };
  const body = buildBody(lead || {});
  if (!body.email && !body.phone) return { skipped: 'no_contact' };
  try {
    const res = await fetchImpl(env.AFRA_OS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AFRA_OS_KEY}` }, body: JSON.stringify(body) });
    if (res.ok) require('./agentEvents').record('autopilot', 'lead_logged', body.source);
    return res.ok ? { ok: true } : { ok: false, status: res.status };
  } catch (e) { console.error('[AfraOS] lead not sent:', e.message); return { ok: false, error: e.message }; }
};

module.exports = { BRAND, STATUSES, SOURCES, enabled, buildBody, logLead };
