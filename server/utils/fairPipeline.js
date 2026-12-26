// Job fair organiser pipeline: stages, input cleaning, overdue rule and counts. Pure, so it is easy to test.
const STAGES = [
  { key: 'lead', label: 'Lead found' },
  { key: 'first_contact', label: 'First contact' },
  { key: 'interested', label: 'Interested' },
  { key: 'package_agreed', label: 'Package agreed' },
  { key: 'fair_created', label: 'Fair created' },
  { key: 'pre_fair', label: 'Pre-fair promotion' },
  { key: 'fair_day', label: 'Fair day' },
  { key: 'after_fair', label: 'After fair' },
  { key: 'renew', label: 'Renew or upsell' },
  { key: 'lost', label: 'Lost' },
];
const TYPES = ['district_office', 'college', 'company', 'association', 'own', 'other'];
const PACKAGES = ['', 'free_listing', 'promotion_pack', 'stalls', 'not_decided'];
const STAGE_KEYS = STAGES.map((s) => s.key);
const CLOSED = new Set(['lost', 'renew']); // nothing is "overdue" once lost, and renew is the last working stage

const txt = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

// Validates the form. Returns { data } with only the fields that were sent, or { error }.
const cleanInput = (body = {}, { creating = false } = {}) => {
  const d = {};
  if (body.name !== undefined || creating) {
    d.name = txt(body.name, 140);
    if (d.name.length < 2) return { error: 'Write the organiser\'s name.' };
  }
  if (body.stage !== undefined) {
    if (!STAGE_KEYS.includes(body.stage)) return { error: 'Choose a stage from the list.' };
    d.stage = body.stage;
  }
  if (body.type !== undefined) { if (!TYPES.includes(body.type)) return { error: 'Choose a type from the list.' }; d.type = body.type; }
  if (body.packageName !== undefined) { if (!PACKAGES.includes(body.packageName)) return { error: 'Choose a package from the list.' }; d.packageName = body.packageName; }
  for (const [k, max] of [['contactPerson', 100], ['source', 200], ['owner', 60], ['nextAction', 200], ['lostReason', 200], ['notes', 2000]]) {
    if (body[k] !== undefined) d[k] = k === 'notes' ? String(body[k] ?? '').trim().slice(0, max) : txt(body[k], max);
  }
  if (body.phone !== undefined) {
    const p = txt(body.phone, 25);
    if (p && !/^[0-9+\-\s()]{6,25}$/.test(p)) return { error: 'The phone number should have only digits, spaces, + and -.' };
    d.phone = p;
  }
  if (body.email !== undefined) {
    const e = txt(body.email, 120).toLowerCase();
    if (e && !/^\S+@\S+\.\S+$/.test(e)) return { error: 'That email address does not look right.' };
    d.email = e;
  }
  for (const k of ['nextActionDate', 'lastContactAt']) {
    if (body[k] !== undefined) {
      if (body[k] === null || body[k] === '') d[k] = null;
      else { const t = new Date(body[k]); if (Number.isNaN(t.getTime())) return { error: 'That date does not look right.' }; d[k] = t; }
    }
  }
  return { data: d };
};

// Overdue: a next-action date earlier than today (India time) on an organiser still being worked.
const indiaDay = (now) => new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
const isOverdue = (o, now = new Date()) => !!(o.nextActionDate && !CLOSED.has(o.stage) && indiaDay(new Date(o.nextActionDate)) < indiaDay(now));

const summarise = (list, now = new Date()) => {
  const counts = Object.fromEntries(STAGE_KEYS.map((k) => [k, 0]));
  let overdue = 0;
  for (const o of list) { if (counts[o.stage] !== undefined) counts[o.stage] += 1; if (isOverdue(o, now)) overdue += 1; }
  return { counts, overdue, total: list.length };
};

module.exports = { STAGES, STAGE_KEYS, TYPES, PACKAGES, cleanInput, isOverdue, summarise };
