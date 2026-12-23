// VV-2: small, safe hooks that send events to Afra OS (brand Velaivaaipu, source, status) through utils/afraOsLead.js.
// Rules: never throws, never waits for Afra OS, candidates are counted only (no lead record), one person once per status (deduped by email and phone).
const { logLead } = require('./afraOsLead');
const events = require('./agentEvents');

// One stable id per person, so a later status (converted) updates the same lead in Afra OS. ASSUMPTION: Afra OS upserts on externalId.
const send = (lead) => logLead({ ...lead, externalId: lead.externalId || `velaivaaipu:${String(lead.email || '').toLowerCase() || String(lead.phone || '').replace(/\D/g, '').slice(-10)}` });
const pick = (u) => (u && (u.profile?.phone || u.recruiterProfile?.phone || u.companyProfile?.phone || u.whatsapp?.number || u.whatsappPhone)) || '';
// Run a hook without ever breaking the request that called it.
const fire = (fn) => { try { Promise.resolve(fn()).catch((e) => console.error('[AfraOS hook]', e.message)); } catch (e) { console.error('[AfraOS hook]', e.message); } };

// A lead from a signed-in person. Candidates (job seekers) are counted, not logged.
const forUser = (userOrId, { source, status = 'new', note = '' } = {}) => fire(async () => {
  const User = require('../models/User');
  const u = userOrId && userOrId._id && userOrId.email !== undefined && userOrId.role && userOrId.role.name !== undefined ? userOrId
    : await User.findById(userOrId && userOrId._id ? userOrId._id : userOrId).populate('role', 'name').select('name email role profile recruiterProfile companyProfile whatsapp whatsappPhone').lean();
  if (!u) return;
  const role = (u.role && u.role.name) || '';
  if (role === 'jobseeker') { events.record('autopilot', 'candidate_counted', source); return; }
  await send({ source, status, name: u.name, email: u.email, phone: pick(u), note });
});

// A lead that is not tied to a signed-in person (a phone number that messaged us, or a college contact).
const forContact = (lead) => fire(() => send(lead || {}));

// A college's contact person (the TPO) by college id.
const forCollege = (collegeId, { source, status = 'new', note = '' } = {}) => fire(async () => {
  const College = require('../models/College');
  const c = await College.findById(collegeId).populate({ path: 'tpoUser', select: 'name email profile' }).select('name tpoUser').lean();
  if (!c || !c.tpoUser) return;
  await send({ source, status, name: c.name, email: c.tpoUser.email, phone: pick(c.tpoUser), note });
});

// Someone paid: mark them converted.
const converted = (userOrId, note = '') => forUser(userOrId, { source: 'website', status: 'converted', note });

module.exports = { fire, forUser, forContact, forCollege, converted, pick };
