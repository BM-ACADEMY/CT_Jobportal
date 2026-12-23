// VV-3: "messaged first" check. No WhatsApp business message goes to a number unless one of these is true:
//   1. the person has messaged our WhatsApp number (an inbound message is stored), or
//   2. the person opted in: a user with whatsapp.optIn (not opted out) or a college student with WhatsApp consent (not opted out), or
//   3. it is the login code template: the person asked for that code themselves on the login screen.
// Everything else is blocked, including by mistake in a new feature. If the check cannot run, the message is blocked (fail closed).
// GetNera, when added later, must call this same check before it sends.
const last10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const otpTemplate = (env = process.env) => env.WA_OTP_TEMPLATE || 'velaivaaipu_login_otp';

const defaultModels = () => ({
  Inbound: require('../models/WhatsAppMessage'), User: require('../models/User'), CollegeStudent: require('../models/CollegeStudent'),
});

// Returns { allowed: boolean, why: string }.
const canMessage = async (phone, { template = '', env = process.env, models } = {}) => {
  const p = last10(phone);
  if (p.length !== 10) return { allowed: false, why: 'no_phone' };
  if (template && template === otpTemplate(env)) return { allowed: true, why: 'login_code' };
  try {
    const m = models || defaultModels();
    const tail = new RegExp(`${p}$`);
    if (await m.Inbound.exists({ direction: 'in', phone: p })) return { allowed: true, why: 'messaged_first' };
    if (await m.User.exists({ 'whatsapp.optIn': true, 'whatsapp.optOutAt': null, 'whatsapp.number': tail })) return { allowed: true, why: 'opted_in' };
    if (await m.CollegeStudent.exists({ 'whatsappConsent.given': true, whatsappOptOut: { $ne: true }, whatsappNumber: tail })) return { allowed: true, why: 'opted_in' };
    return { allowed: false, why: 'not_messaged_first' };
  } catch (e) {
    console.error('[WhatsApp gate] check failed, blocking the send:', e.message);
    return { allowed: false, why: 'check_failed' };
  }
};
module.exports = { canMessage, last10, otpTemplate };
