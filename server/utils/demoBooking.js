// Books a demo slot for a college enquiry, assigns the demo owner (Karthika or Kamar, in turn), tells both sides and logs the lead.
// Never throws on mail or CRM problems: the booking itself is saved first.
const { pickDemoOwner } = require('./autopilot');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const bookDemo = async (m, slot, { env = process.env, sendEmail = require('./sendEmail'), logLead = require('./afraOsLead').logLead, count } = {}) => {
  if (m.demo && m.demo.status === 'booked') return { already: true, slot: m.demo.slot, owner: m.demo.owner };
  const n = count != null ? count : (await require('../models/ContactMessage').countDocuments({ 'demo.status': 'booked' }));
  const owner = pickDemoOwner(env.DEMO_OWNER_EMAILS, n);
  m.demo = { slot: String(slot).slice(0, 40), owner, status: 'booked' };
  m.status = 'read';
  await m.save();
  const lead = `${esc(m.name)} (${esc(m.email)})`;
  if (owner) sendEmail({ email: owner, subject: `Demo booked: ${m.name}, ${m.demo.slot}`, html: `<p>A college demo is booked for <b>${esc(m.demo.slot)}</b>.</p><p>Lead: ${lead}</p><p>Message: ${esc(m.message)}</p><p>Please call or meet them at that time.</p>` }).catch(() => {});
  sendEmail({ email: m.email, subject: 'Your Velaivaaipu demo is booked', html: `<p>Hi ${esc(String(m.name || '').split(/\s+/)[0])},</p><p>Your free demo is booked for <b>${esc(m.demo.slot)}</b>. Our team will call you then.</p><p>Velaivaaipu team</p>` }).catch(() => {});
  logLead({ name: m.name, email: m.email, source: 'college-enquiry', status: 'demo_booked', note: `${m.demo.slot} owner ${owner || 'unassigned'}`, externalId: `contact:${m._id}` }).catch(() => {});
  require('./agentEvents').record('autopilot', 'demo_booked', String(m._id));
  return { booked: true, slot: m.demo.slot, owner };
};
module.exports = { bookDemo };
