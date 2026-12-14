// WhatsApp OTP login. Pure logic with injectable dependencies so it can be tested without a database.
// Off unless WHATSAPP_LOGIN_ENABLED=true.
const crypto = require('crypto');

const CODE_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 3;
const DEFAULT_DAILY_CAP = 500;

const isEnabled = (env = process.env) => String(env.WHATSAPP_LOGIN_ENABLED || '') === 'true';

// India only for version 1: 10 digits starting 6-9, with or without +91 / 91 / 0.
const normalizeIndianMobile = (raw) => {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (!/^[6-9]\d{9}$/.test(d)) return null;
  return `91${d}`;
};

const hashCode = (code, secret = process.env.JWT_SECRET || 'dev') =>
  crypto.createHash('sha256').update(`${secret}:${code}`).digest('hex');

const placeholderEmail = (phone) => `${phone}@whatsapp.portal`; // ".portal" addresses are never mailed
const isPlaceholderEmail = (email) => /\.portal\s*$/i.test(String(email || ''));
const maskEmail = (e) => String(e).replace(/^(.).*(@.*)$/, '$1***$2');

const err = (status, msg) => Object.assign(new Error(msg), { status, msg });

// deps: { PhoneOtp, User, Role, sendTemplate, sendEmail, otpEmail, now, env, secret }
const requestCode = async (rawPhone, deps) => {
  const env = deps.env || process.env;
  const now = deps.now ? deps.now() : new Date();
  if (!isEnabled(env)) throw err(503, 'WhatsApp login is not available right now.');
  const phone = normalizeIndianMobile(rawPhone);
  if (!phone) throw err(400, 'Enter a valid 10-digit Indian mobile number.');

  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (await deps.PhoneOtp.countDocuments({ phone, createdAt: { $gt: hourAgo } }) >= MAX_SENDS_PER_HOUR) {
    throw err(429, 'Too many codes requested for this number. Please try again in an hour.');
  }
  const cap = parseInt(env.WA_OTP_DAILY_CAP, 10) || DEFAULT_DAILY_CAP;
  if (await deps.PhoneOtp.countDocuments({ createdAt: { $gt: dayAgo } }) >= cap) {
    throw err(503, 'Too many codes sent today. Please try again tomorrow or use email login.');
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const channelRecord = { phone, hash: hashCode(code, deps.secret), expiresAt: new Date(now.getTime() + CODE_TTL_MS), createdAt: now };

  const wa = await deps.sendTemplate({
    to: phone,
    template: env.WA_OTP_TEMPLATE || 'velaivaaipu_login_otp',
    params: [code],
    urlButtonParam: code,
  });
  if (wa && wa.ok) {
    await deps.PhoneOtp.create({ ...channelRecord, channel: 'whatsapp' });
    return { sent: 'whatsapp' };
  }

  // WhatsApp did not deliver: fall back to an email code, only for a number already linked to a real email.
  const existing = await deps.User.findOne({ whatsappPhone: phone });
  if (existing && existing.email && !isPlaceholderEmail(existing.email) && deps.sendEmail) {
    const mailed = await deps.sendEmail({
      email: existing.email,
      kind: 'code',
      subject: 'Your Velaivaaipu login code',
      html: deps.otpEmail ? deps.otpEmail(existing.name, code) : `<p>Your login code is <b>${code}</b>. It expires in 5 minutes.</p>`,
    });
    if (mailed !== false) {
      await deps.PhoneOtp.create({ ...channelRecord, channel: 'email' });
      return { sent: 'email', maskedEmail: maskEmail(existing.email) };
    }
  }
  throw err(502, 'We could not send the code. Please try again in a few minutes.');
};

// Returns the user (existing or newly created job seeker) once the code is right.
const verifyCode = async (rawPhone, rawCode, deps) => {
  const env = deps.env || process.env;
  const now = deps.now ? deps.now() : new Date();
  if (!isEnabled(env)) throw err(503, 'WhatsApp login is not available right now.');
  const phone = normalizeIndianMobile(rawPhone);
  const code = String(rawCode || '').trim();
  if (!phone || !/^\d{6}$/.test(code)) throw err(400, 'Enter the 6-digit code.');

  const rec = await deps.PhoneOtp.findOne({ phone, expiresAt: { $gt: now } }).sort({ createdAt: -1 });
  if (!rec) throw err(400, 'Invalid or expired code.');
  if (rec.attempts >= MAX_ATTEMPTS) {
    await deps.PhoneOtp.deleteMany({ phone });
    throw err(429, 'Too many incorrect attempts. Please request a new code.');
  }
  const a = Buffer.from(rec.hash);
  const b = Buffer.from(hashCode(code, deps.secret));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    rec.attempts += 1;
    await rec.save();
    throw err(400, 'Invalid or expired code.');
  }
  await deps.PhoneOtp.deleteMany({ phone });

  let user = await deps.User.findOne({ whatsappPhone: phone }).populate('role');
  // A sign-up that chose "verify by WhatsApp": the right code proves the number, so the account becomes verified.
  if (user && !user.isVerified && user.password) {
    user.isVerified = true;
    user.whatsappVerifiedAt = now;
    user.otp = null;
    user.otpExpiry = null;
    await user.save();
  }
  // One number, one account: if a verified email account already has this number, the code proves it is the
  // owner, so link the number to that account instead of creating a second one.
  if (!user && deps.findPhoneOwner) {
    const owner = await deps.findPhoneOwner(phone);
    if (owner) {
      owner.whatsappPhone = phone;
      owner.whatsappVerifiedAt = now;
      await owner.save();
      user = await deps.User.findOne({ _id: owner._id }).populate('role');
    }
  }
  if (!user) {
    const role = await deps.Role.findOne({ name: 'jobseeker' });
    if (!role) throw err(500, 'Server error');
    user = await deps.User.create({
      name: 'Velaivaaipu user',
      email: placeholderEmail(phone),
      whatsappPhone: phone,
      whatsappVerifiedAt: now,
      role: role._id,
      isVerified: true,
    });
    await user.populate('role');
  }
  if (user.isAdminBlocked) throw err(403, 'Account blocked');
  return user;
};

module.exports = {
  isEnabled, normalizeIndianMobile, hashCode, placeholderEmail, isPlaceholderEmail,
  requestCode, verifyCode, CODE_TTL_MS, MAX_ATTEMPTS, MAX_SENDS_PER_HOUR,
};
