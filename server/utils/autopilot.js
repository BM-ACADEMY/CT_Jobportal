// Autopilot rules for Velaivaaipu. Pure functions, no database, so they can be tested. The AI is only a helper:
// every decision here is rule-based, and nothing is ever hidden or deleted. A "flag" only puts the job in front of a person.
const { jobScamFlags } = require('./jobScamFlags');
const plain = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const HOLD_REASONS = ['asks_for_money', 'private_chat_or_otp', 'pay_too_good', 'inappropriate_content', 'duplicate_post'];

// job: { title, description, salary, location }, company: { is_verified }, dupCount: same title + company already live
const reviewJob = ({ job = {}, company = {}, dupCount = 0 } = {}) => {
  const reasons = [...jobScamFlags({ title: job.title, description: job.description })];
  const text = plain(job.description);
  if (!company || company.is_verified !== true) reasons.push('company_not_verified');
  if (text.length < 60) reasons.push('description_too_short');
  if (/\b[6-9]\d{9}\b/.test(text) && !/walk-?in|contact|hr/i.test(text)) reasons.push('phone_only_contact');
  if (/https?:\/\/(?!velaivaaipu\.in)/i.test(text)) reasons.push('external_link_in_text');
  if (dupCount > 0) reasons.push('duplicate_post');
  // Serious reasons are held automatically (hidden from public lists, admins and the company are told). The rest are only flagged.
  const hold = reasons.some((r) => HOLD_REASONS.includes(r));
  return { decision: reasons.length ? 'flag' : 'approve', reasons, hold };
};

// College enquiry: a draft reply from approved facts only. It never states a price (the plans page is the source).
const isCollege = (e = {}) => /college|university|campus|placement|principal|tpo/i.test(`${e.segment || ''} ${e.subject || ''} ${e.message || ''}`);
const demoSlots = ({ now = new Date(), env = process.env, count = 3 } = {}) => {
  const times = String(env.DEMO_SLOT_TIMES || '11:00,15:00').split(',').map((s) => s.trim()).filter(Boolean);
  const out = []; const d = new Date(now.getTime() + 5.5 * 3600000); // IST wall clock in UTC fields
  for (let i = 1; out.length < count && i < 14; i += 1) {
    const day = new Date(d.getTime() + i * 86400000);
    if (day.getUTCDay() === 0) continue; // no Sundays
    out.push(`${day.toISOString().slice(0, 10)} ${times[out.length % times.length]} IST`);
  }
  return out;
};
const buildEnquiryReply = (e = {}, { slots = demoSlots(), links = [] } = {}) => {
  const name = String(e.name || 'there').split(/\s+/)[0].slice(0, 40);
  return {
    needsKamar: !isCollege(e),
    subject: 'Velaivaaipu for your college: free demo',
    body: `Hi ${name},\n\nThank you for writing to Velaivaaipu. We help colleges get students job-ready: a skill test, certificates and company drives, all in one place.\n\nThe quickest way to see it is a free 20-minute demo with Kamar. Pick a slot (tap Book, or reply with the number):\n${slots.map((s, i) => `${i + 1}. ${s}${links[i] ? `\n   Book: ${links[i]}` : ''}`).join('\n')}\n\nCurrent college plans and prices are on https://velaivaaipu.in/plans.\n\nRegards,\nVelaivaaipu team`,
    slots,
  };
};

const buildDailyReport = (c = {}) => {
  const n = (k) => Number(c[k] || 0);
  const lines = [
    `Posts checked: ${n('checked')} | approved: ${n('approved')} | flagged for you: ${n('flagged')}`,
    `New companies: ${n('newCompanies')} | new job seekers: ${n('newSeekers')}`,
    `College enquiries: ${n('enquiries')} | demos booked: ${n('demos')}`,
    `AI spend this month: ₹${Math.round(n('aiSpend') * 100) / 100} of ₹${n('aiBudget') || 1000}`,
  ];
  if (c.flaggedList && c.flaggedList.length) lines.push('Flagged: ' + c.flaggedList.slice(0, 8).map((f) => `${f.title} (${f.reasons.join(', ')})`).join('; '));
  return { subject: 'Velaivaaipu autopilot: daily report', text: lines.join('\n') };
};

// Demo owner: Karthika or Kamar, in turn. DEMO_OWNER_EMAILS is a comma list; the lead's number decides whose turn it is.
const pickDemoOwner = (list, n = 0) => { const o = String(list || '').split(',').map((s) => s.trim()).filter(Boolean); return o.length ? o[Math.abs(n) % o.length] : ''; };

module.exports = { HOLD_REASONS, pickDemoOwner, reviewJob, isCollege, demoSlots, buildEnquiryReply, buildDailyReport };
