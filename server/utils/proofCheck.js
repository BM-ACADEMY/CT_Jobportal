// Verification agent, step 1: checks that need no AI. Pure (no database, no network) so it can be tested.
// Each check is { key, status: 'ok' | 'warn' | 'fail' | 'info', text }. The agent only recommends; an admin decides.
const { emailKind } = require('./emailKind');

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
// GST state codes for the states this site mostly sees. A code not listed is reported as "info", never as a problem.
const GST_STATES = { '07': 'delhi', '24': 'gujarat', '27': 'maharashtra', '29': 'karnataka', '32': 'kerala', '33': 'tamil nadu', '34': 'puducherry', '36': 'telangana', '37': 'andhra pradesh' };
const ALIASES = { 'tamil nadu': ['tamil nadu', 'tamilnadu', 'chennai', 'coimbatore', 'madurai', 'trichy', 'tiruchirappalli', 'salem', 'vellore', 'cuddalore', 'villupuram'],
  puducherry: ['puducherry', 'pondicherry', 'pondy', 'karaikal', 'yanam', 'mahe'],
  karnataka: ['karnataka', 'bengaluru', 'bangalore', 'mysuru', 'mysore'], kerala: ['kerala', 'kochi', 'cochin', 'thiruvananthapuram', 'trivandrum'],
  telangana: ['telangana', 'hyderabad'], 'andhra pradesh': ['andhra', 'visakhapatnam', 'vijayawada', 'tirupati'],
  maharashtra: ['maharashtra', 'mumbai', 'pune'], delhi: ['delhi', 'new delhi', 'noida', 'gurgaon', 'gurugram'], gujarat: ['gujarat', 'ahmedabad', 'surat'] };

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['pvt', 'ltd', 'private', 'limited', 'llp', 'inc', 'the', 'and', 'company', 'co', 'india', 'solutions', 'services', 'technologies', 'technology', 'tech']);
const nameWords = (name) => norm(name).split(' ').filter((w) => w.length > 2 && !STOP.has(w));
const mentionsName = (text, name) => {
  const words = nameWords(name);
  if (!words.length) return false;
  const t = norm(text);
  return words.every((w) => t.includes(w));
};

// facts: { company: { name, website, location }, proof: { type, value }, email, sameGstElsewhere: bool, sameNameElsewhere: bool,
//          site: { html } | { error } | null, linkedinTitle: string | null }
const runChecks = (facts = {}) => {
  const out = [];
  const c = facts.company || {};
  const p = facts.proof || {};
  const add = (key, status, text) => out.push({ key, status, text });

  if (p.type === 'gst') {
    const gst = String(p.value || '').toUpperCase();
    if (!GSTIN.test(gst)) add('gst_format', 'fail', 'The GST number is not in the right format.');
    else {
      add('gst_format', 'ok', 'The GST number is in the right format.');
      const state = GST_STATES[gst.slice(0, 2)];
      if (!state) add('gst_state', 'info', `GST state code ${gst.slice(0, 2)} is not on our list, so the state was not compared.`);
      else if (c.location) {
        const loc = norm(c.location);
        const hit = (ALIASES[state] || [state]).some((a) => loc.includes(a));
        add('gst_state', hit ? 'ok' : 'warn', hit ? `The GST state (${state}) matches the company location.` : `The GST state is ${state}, but the company location is "${c.location}".`);
      }
    }
    if (facts.sameGstElsewhere) add('gst_duplicate', 'fail', 'This GST number was already sent by another company.');
  }
  if (facts.sameNameElsewhere) add('name_duplicate', 'warn', 'Another company on the site has the same name.');

  const ek = emailKind(facts.email, c.website);
  if (ek.kind === 'official' && ek.matchesWebsite) add('email_domain', 'ok', 'The signup email is on the same domain as the website.');
  else if (ek.kind === 'official') add('email_domain', 'warn', 'The signup email is a company email, but its domain differs from the website.');
  else add('email_domain', 'info', 'The signup email is a free email address.');

  if (facts.site) {
    if (facts.site.error) add('website', 'warn', `The website could not be opened (${facts.site.error})`);
    else if (mentionsName(facts.site.html, c.name)) add('website', 'ok', 'The website opens and mentions the company name.');
    else add('website', 'warn', 'The website opens but does not mention the company name.');
  }
  if (p.type === 'linkedin' && facts.linkedinTitle != null) {
    if (mentionsName(facts.linkedinTitle, c.name)) add('linkedin', 'ok', 'The LinkedIn page name matches the company name.');
    else add('linkedin', 'warn', 'The LinkedIn page name does not match the company name.');
  }
  return out;
};

// ai: null (not used) or { fit: 'yes' | 'partly' | 'no', reason }. The AI can only add a signal; it never makes a company look genuine alone.
const recommend = (checks, ai = null) => {
  const all = [...checks];
  if (ai && ai.fit === 'yes') all.push({ key: 'ai', status: 'ok', text: ai.reason || 'The website fits what the company says it does.' });
  else if (ai && ai.fit) all.push({ key: 'ai', status: 'warn', text: ai.reason || 'The website only partly fits what the company says it does.' });
  const fails = all.filter((x) => x.status === 'fail').length;
  const warns = all.filter((x) => x.status === 'warn').length;
  const oks = all.filter((x) => x.status === 'ok' && x.key !== 'ai').length; // the AI never counts as a positive signal
  const verdict = fails ? 'risky' : warns || oks < 2 ? 'needs_look' : 'genuine';
  const label = { risky: 'Looks risky', needs_look: 'Needs a look', genuine: 'Looks genuine' }[verdict];
  const reasons = all.filter((x) => x.status !== 'info').map((x) => x.text).slice(0, 6);
  return { verdict, label, reasons, checks: all };
};

module.exports = { runChecks, recommend, mentionsName, GSTIN };
