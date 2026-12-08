const PhoneOtp = require('../models/PhoneOtp');
const User = require('../models/User');
const Role = require('../models/Role');
const sendEmail = require('../utils/sendEmail');
const { sendWhatsAppTemplate } = require('../utils/whatsapp');
const { requestCode, verifyCode, isEnabled } = require('../utils/whatsappLogin');

const deps = () => ({ PhoneOtp, User, Role, sendTemplate: sendWhatsAppTemplate, sendEmail });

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

module.exports = { status, request, verify };
