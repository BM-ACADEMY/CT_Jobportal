const PhoneOtp = require('../models/PhoneOtp');
const User = require('../models/User');
const Role = require('../models/Role');
const sendEmail = require('../utils/sendEmail');
const { sendWhatsAppTemplate } = require('../utils/whatsapp');
const { requestCode, verifyCode, isEnabled } = require('../utils/whatsappLogin');

const { findPhoneOwner } = require('../utils/phoneUnique');
const deps = () => ({ PhoneOtp, User, Role, sendTemplate: sendWhatsAppTemplate, sendEmail, findPhoneOwner: (phone) => findPhoneOwner(User, phone) });

// @route GET /api/auth/whatsapp/status  (lets the login page decide whether to show the button)
const status = (req, res) => res.json({ enabled: isEnabled() });

// @route POST /api/auth/whatsapp/request  { phone }
const request = async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await requestCode(req.body && req.body.phone, deps()));
  } catch (e) {
    if (!e.status) console.error('WhatsApp login request error:', e.message);
    res.status(e.status || 500).json({ msg: e.msg || 'Server error' });
  }
};

// @route POST /api/auth/whatsapp/verify  { phone, code }
const verify = async (req, res) => {
  try {
    const { generateToken, ensureFreePlan, recordLogin } = require('./authController');
    const user = await verifyCode(req.body && req.body.phone, req.body && req.body.code, deps());
    const roleName = user.role?.name || 'jobseeker';
    await ensureFreePlan(user, roleName);
    await recordLogin(user);
    res.set('Cache-Control', 'no-store');
    res.json({
      token: generateToken(user._id, roleName),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: roleName,
        avatar: user.avatar,
        coverPic: user.coverPic,
        savedJobs: user.savedJobs || [],
        subscription: user.subscription,
        subscriptionExpiry: user.subscriptionExpiry,
        downloadsUsed: user.downloadsUsed || 0,
        isSocialIncomplete: user.isSocialIncomplete,
        display_id: user.display_id,
      },
    });
  } catch (e) {
    if (!e.status) console.error('WhatsApp login verify error:', e.message);
    res.status(e.status || 500).json({ msg: e.msg || 'Server error' });
  }
};

// @route POST /api/auth/whatsapp/resend-signup  { email }
// New code for a sign-up that chose "verify by WhatsApp" (no bot check: the number and hourly limits still apply).
const resendSignup = async (req, res) => {
  try {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase();
    const user = email ? await User.findOne({ email, isVerified: false }) : null;
    if (!user || !user.whatsappPhone) return res.json({ sent: 'whatsapp' });
    res.set('Cache-Control', 'no-store');
    res.json(await requestCode(user.whatsappPhone, deps()));
  } catch (e) {
    if (!e.status) console.error('WhatsApp sign-up resend error:', e.message);
    res.status(e.status || 500).json({ msg: e.msg || 'Server error' });
  }
};

module.exports = { status, request, verify, resendSignup };
