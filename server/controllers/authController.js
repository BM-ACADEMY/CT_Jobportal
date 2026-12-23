const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { issueSocialLoginCode, consumeSocialLoginCode } = require('../utils/socialLoginCode');
const { getJwtSecret, TOKEN_TTL } = require('../config/jwt');
const User = require('../models/User');
const Role = require('../models/Role');
const Company = require('../models/Company');
const Subscription = require('../models/Subscription');
const CampusDrive = require('../models/CampusDrive');
const sendEmail = require('../utils/sendEmail');
const { otpEmail } = require('../utils/emailTemplates');
const { hasCompanyAccess } = require('../utils/companyAccess');
const { cleanInterestedCategories } = require('../config/jobCategories');
const { isSelfServeRole } = require('../utils/selfServeRoles');
const { sendWelcomeEmail } = require('../utils/lifecycleEmails');

// "Manage Drive" is a capability layered on top of whatever role a user already has —
// surfaced on every user payload so the client can show the sidebar entry regardless of role.
const hasInchargeDrives = (userId) => CampusDrive.exists({
  inCharges: { $elemMatch: { user: userId, status: 'accepted' } }
}).then(Boolean);

// Auto-assign the free plan if the user has no subscription
const ensureFreePlan = async (user, roleName) => {
  if (roleName === 'org_employee') return;
  const hasValidSubscription = user.subscription || (user.subscriptionExpiry && new Date(user.subscriptionExpiry) > new Date());
  if (hasValidSubscription) return;
  
  try {
    const freePlan = await Subscription.findOne({ price: 0, isActive: true, role: roleName });
    if (freePlan) {
      user.subscription = freePlan._id;
      user.subscriptionDetails = freePlan.toObject();
      user.subscriptionExpiry = null;
      await user.save();
      await user.populate('subscription');
    }
  } catch (e) {
    console.error('ensureFreePlan error:', e.message);
  }
};

const generateOTP = () => crypto.randomInt(100000, 1000000).toString();

const MAX_OTP_ATTEMPTS = 5;
const GENERIC_SERVER_ERROR = 'Something went wrong. Please try again.';

// Coerces request-body values to plain strings so objects like {"$ne": null} can never reach a query.
const cleanEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

// Checks an OTP with a per-OTP attempt limit. On a wrong guess the counter is saved; after
// MAX_OTP_ATTEMPTS the OTP is burned and the user has to request a new one.
const checkOtp = async (user, submitted) => {
  const stats = require('../utils/otpEvents');
  if (!user.otp || !user.otpExpiry) { stats.record('no_code', '', user); return 'invalid'; }
  if (user.otpExpiry < new Date()) { stats.record('expired', '', user); return 'invalid'; }
  if ((user.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
    user.otp = null; user.otpExpiry = null; user.otpAttempts = 0;
    await user.save();
    stats.record('locked', '', user);
    return 'locked';
  }
  const a = Buffer.from(String(user.otp));
  const b = Buffer.from(typeof submitted === 'string' ? submitted : '');
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) { stats.record('verified', '', user); return 'ok'; }
  stats.record('wrong', '', user);
  user.otpAttempts = (user.otpAttempts || 0) + 1;
  await user.save();
  return 'invalid';
};
const otpFailureResponse = (res, status) => (
  status === 'locked'
    ? res.status(429).json({ msg: 'Too many incorrect attempts. Please request a new OTP.' })
    : res.status(400).json({ msg: 'Invalid or expired OTP' })
);

// Records a new open session on login; capped to the most recent 50 entries.
const recordLogin = async (user) => {
  user.lastLoginAt = new Date();
  user.sessionLogs = user.sessionLogs || [];
  user.sessionLogs.push({ loginAt: user.lastLoginAt, logoutAt: null, durationMinutes: 0 });
  if (user.sessionLogs.length > 50) user.sessionLogs = user.sessionLogs.slice(-50);
  await user.save();
};

const generateToken = (userId, roleName) => {
  return jwt.sign(
    { id: userId, role: roleName },
    getJwtSecret(),
    { expiresIn: TOKEN_TTL }
  );
};

const { notifyRoles } = require('../utils/inAppNotifications');

// @desc    Register a new user (sends OTP)
// @route   POST /api/auth/register
const { cleanReferrer } = require('../utils/referral');

const registerUser = async (req, res) => {
  try {
    const { name, password, role, collegeName, collegeEmail, collegePhone, tpoPhone, phone } = req.body;
    const collegeRole = require('../utils/collegeRole').cleanCollegeRole(req.body.collegeRole);
    const email = cleanEmail(req.body.email);
    const normalizedEmail = email;
    // Job seekers need a usable mobile number: counsellors and recruiters call them, and tests tie results to it.
    if (role === 'jobseeker' && !require('../utils/phoneRule').valid(phone)) {
      return res.status(400).json({ msg: 'Please enter a valid mobile number.' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ msg: 'Please enter a valid email address' });
    }
    if (typeof name !== 'string' || !name.trim() || typeof password !== 'string') {
      return res.status(400).json({ msg: 'Name and password are required' });
    }
    // Only the four public roles may be chosen at sign-up; admin/subadmin/etc. are never self-serve.
    if (!isSelfServeRole(role)) {
      return res.status(400).json({ msg: 'Invalid role specified' });
    }

    // Password Validation: 6 chars, 1 capital, 1 number, 1 symbol
    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+={}\[\]:;"'<>,.?/\\|~`\-]).{6,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ 
        msg: 'Password must be at least 6 characters long and include an uppercase letter, a number, and a special character.' 
      });
    }

    // One mobile number = one account (and one email = one account). The person picks which one to verify.
    const wa = require('../utils/whatsappLogin');
    let waPhone = null;
    if (role === 'jobseeker') {
      if (await require('../utils/phoneUnique').findPhoneOwner(User, phone)) {
        return res.status(400).json({ msg: 'This mobile number is already used by another account. Please sign in, or use a different number.' });
      }
      if (req.body.verifyVia === 'whatsapp') {
        waPhone = wa.normalizeIndianMobile(phone);
        if (!wa.isEnabled() || !waPhone) {
          return res.status(400).json({ msg: 'WhatsApp codes work for Indian mobile numbers only. Please verify by email instead.' });
        }
      }
    }

    let user = await User.findOne({ email: normalizedEmail });
    if (user) {
      if (user.isVerified) {
        return res.status(400).json({ msg: 'This email is already registered. Please sign in, or use a different email.' });
      }
      // If user exists but NOT verified, we will overwrite their details (allow them to resend OTP)
      await User.deleteOne({ email: normalizedEmail });
    }

    const roleDoc = await Role.findOne({ name: role });
    if (!roleDoc) {
      return res.status(400).json({ msg: 'Invalid role specified' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    user = new User({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: roleDoc._id,
      isVerified: false,
      otp,
      otpExpiry,
      profile: {
        phone: phone || (role === 'college' && tpoPhone ? tpoPhone : ''),
        interestedCategories: role === 'jobseeker' ? cleanInterestedCategories(req.body.interestedCategories) : []
      },
      ...(role === 'college' && tpoPhone ? {} : {}), // Keep college-specific profile logic as needed or handle above
    });

    if (waPhone) {
      // An unfinished sign-up never keeps a number locked.
      await User.deleteMany({ whatsappPhone: waPhone, isVerified: false });
      user.whatsappPhone = waPhone;
      user.otp = null;
      user.otpExpiry = null;
    }

    // Optional tick at sign-up: allow sister brands to contact about training and hiring.
    if (req.body.brandConsent === true) user.brandConsent = { contact: true, at: new Date(), withdrawnAt: null, source: 'signup' };

    user.signupSource = require('../utils/signupSource').cleanUtm(req.body.utm);

    // Invite link: remember who invited this person, only if that account really exists.
    const inviter = cleanReferrer(req.body.ref);
    if (inviter && role === 'jobseeker' && await User.exists({ _id: inviter })) user.referredBy = inviter;

    await user.save();
    require('../utils/afraOsHooks').forUser({ _id: user._id, email: user.email, name: user.name, role: { name: role }, profile: user.profile }, { source: ['company', 'recruiter', 'college'].includes(role) ? `signup-${role}` : 'website', note: `Signed up as ${role}` });

    notifyRoles({
      io: req.io,
      roles: ['admin', 'subadmin'],
      title: 'New user registered',
      message: `${name} registered as ${role}.`,
      type: 'user_registered',
      link: '/admin/users',
      metadata: { userId: user._id, role }
    }).catch(err => console.error('Registration notification failed:', err.message));

    if (role === 'college') {
      const College = require('../models/College');
      const generateDisplayId = require('../utils/generateDisplayId');
      const year = new Date().getFullYear();
      const displayId = await generateDisplayId('VG', year);
      const college = new College({
        name: collegeName || `${name}'s Institute`,
        code: `CAMP-${Date.now().toString().slice(-4)}`,
        collegeEmail: collegeEmail || '',
        collegePhone: collegePhone || '',
        tpoUser: user._id,
        principalName: name || 'Principal',
        principalEmail: normalizedEmail,
        departments: [
          { name: 'Computer Science', code: 'CS' },
          { name: 'Information Technology', code: 'IT' },
          { name: 'Electronics & Communication', code: 'ECE' },
          { name: 'Mechanical Engineering', code: 'MECH' }
        ],
        subscriptionTier: 'campus_free',
        isActive: true,
        display_id: displayId
      });
      await college.save();
      user.collegeProfile = { college: college._id, designation: collegeRole };
      await user.save();

      // A new college gets a call within 24 hours. Goes into Needs action so someone owns it. Never blocks signup.
      try {
        const AdminRequest = require('../models/AdminRequest');
        await AdminRequest.create({
          user: user._id, type: 'college_call', college: college._id,
          bookingName: name, bookingPhone: tpoPhone || phone || collegePhone || '', bookingEmail: normalizedEmail,
          notes: `New college signed up: ${college.name}. Call the TPO within 24 hours to welcome them and help with the first student upload.`,
        });
        notifyRoles({
          io: req.io, roles: ['admin'], title: 'New college: call within 24 hours',
          message: `${college.name} just registered (${name}${tpoPhone || phone ? `, ${tpoPhone || phone}` : ''}). Call them within 24 hours.`,
          type: 'general', link: '/admin/requests',
        }).catch(err => console.error('College call notice failed:', err.message));
        require('../utils/requestOwnerAlert').alertRequestOwner({ io: req.io, title: 'New college: call within 24 hours', message: `${college.name} just registered (${name}). Please call them within 24 hours.`, requestType: 'college_call' });
      } catch (err) { console.error('College call task failed:', err.message); }
    }

    // Chose WhatsApp: send the code to the number instead of the email.
    if (waPhone) {
      try {
        const { requestCode } = wa;
        const { PhoneOtp } = { PhoneOtp: require('../models/PhoneOtp') };
        const sent = await requestCode(waPhone, {
          PhoneOtp, User, Role, sendEmail,
          sendTemplate: require('../utils/whatsapp').sendWhatsAppTemplate,
        });
        return res.status(201).json({
          requireOtp: true, verifyVia: 'whatsapp', email: user.email, phone: waPhone,
          msg: sent.sent === 'email' ? `WhatsApp could not deliver, so we emailed the code to ${sent.maskedEmail}.` : 'We sent a 6-digit code to your WhatsApp.',
        });
      } catch (e) {
        if (!e.status) console.error('Sign-up WhatsApp code error:', e.message);
        // The account stays unverified; the person can resend or sign up again with email.
        return res.status(e.status || 502).json({ msg: e.msg || 'We could not send the code. Please try again, or verify by email.' });
      }
    }

    // Send OTP Email
    const htmlContent = otpEmail({ title: 'Welcome to Velaivaaipu', name, otp, intro: 'Thank you for registering. Use this code to verify your email address.' });

    const emailSent = await require('../utils/otpEvents').sendTracked(sendEmail, 'register', user, {
      email,
      subject: 'Verify Your Email - Velaivaaipu',
      html: htmlContent
    });

    if (!emailSent) {
      return res.status(201).json({ 
        requireOtp: true, 
        email: user.email, 
        msg: 'Registration successful but failed to send OTP email. Please use the resend OTP option.' 
      });
    }

    res.status(201).json({ requireOtp: true, email: user.email, msg: 'OTP sent to your email.' });
  } catch (err) {
    console.error('Registration Error:', err.message);
    res.status(500).json({ msg: GENERIC_SERVER_ERROR });
  }
};

// @desc    Verify OTP for Registration or Login
// @route   POST /api/auth/verify-otp
const verifyOtp = async (req, res) => {
  try {
    const { otp } = req.body;
    const normalizedEmail = cleanEmail(req.body.email);

    const user = await User.findOne({ email: normalizedEmail }).populate(['role', 'subscription']);
    if (!user) {
      return res.status(400).json({ msg: 'Invalid or expired OTP' });
    }

    const otpStatus = await checkOtp(user, otp);
    if (otpStatus !== 'ok') return otpFailureResponse(res, otpStatus);

    const firstVerification = !user.isVerified;

    // Mark verified
    user.isVerified = true;
    user.otp = null;
    user.otpExpiry = null;
    user.otpAttempts = 0;
    await user.save();

    const roleName = user.role.name;
    const token = generateToken(user._id, roleName);

    await ensureFreePlan(user, roleName);
    await recordLogin(user);
    if (firstVerification) sendWelcomeEmail(user, roleName).catch(() => {});

    // `subscription` stays the user's own individual plan — it governs their personal
    // capacity (e.g. job postings made for themselves) and is what they purchase on the
    // Subscription page. `organizationSubscription` is the org's plan, kept fully separate,
    // for org-shared features (ATS, analytics, etc.) that only apply while team-managed.
    let employerCompanyName = null;
    let organizationSubscription = null;
    let organizationSubscriptionExpiry = null;

    const employerCompanyId = roleName === 'org_employee'
      ? user.employerCompany
      : (roleName === 'recruiter' && user.isTeamManaged) ? user.company : null;

    if (employerCompanyId) {
      const employer = await Company.findById(employerCompanyId).populate('subscription');
      organizationSubscription = employer?.subscription || null;
      organizationSubscriptionExpiry = employer?.subscriptionExpiry || null;
      employerCompanyName = employer?.name || null;
    }

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: roleName,
        avatar: user.avatar,
        coverPic: user.coverPic,
        profile: user.profile,
        savedJobs: user.savedJobs || [],
        subscription: user.subscription,
        subscriptionExpiry: user.subscriptionExpiry,
        organizationSubscription,
        organizationSubscriptionExpiry,
        downloadsUsed: user.downloadsUsed || 0,
        messagesUsed: user.messagesUsed || 0,
        counsellingSessionsUsed: user.counsellingSessionsUsed || 0,
        company: user.company || null,
        employerCompany: user.employerCompany || null,
        employerCompanyName,
        purchasedFeatures: user.purchasedFeatures || [],
        hasInchargeDrives: await hasInchargeDrives(user._id),
        display_id: user.display_id,
        isPhoneVisible: user.isPhoneVisible,
      }
    });

  } catch (err) {
    console.error('Verify OTP Error:', err.message);
    res.status(500).json({ msg: GENERIC_SERVER_ERROR });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { password } = req.body;
    const email = cleanEmail(req.body.email);
    const normalizedEmail = email;
    if (!normalizedEmail || typeof password !== 'string') {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const user = await User.findOne({ email: normalizedEmail }).populate(['role', 'subscription']);
    if (!user || !user.password) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    if (user.isAdminBlocked) {
      return res.status(403).json({ msg: 'Access denied: Account blocked.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    if (!user.isVerified) {
      // Send the code again. A code that is still valid is sent as it is (see utils/otpReuse.js), so a slow mail never leaves a dead code.
      const plan = require('../utils/otpReuse').planOtp(user, generateOTP);
      const otp = plan.otp;
      user.otp = otp;
      user.otpAttempts = plan.otpAttempts;
      user.otpExpiry = plan.otpExpiry;
      await user.save();

      const htmlContent = otpEmail({ title: 'Verify your account', name: user.name, otp, intro: "You tried to log in, but your email isn't verified yet. Use this code to verify it." });
      const emailSent = await require('../utils/otpEvents').sendTracked(sendEmail, 'login', user, { email, subject: 'Verify Your Email - Velaivaaipu', html: htmlContent });
      
      const msg = emailSent 
        ? 'Account not verified. New OTP sent.' 
        : 'Account not verified. Failed to send OTP email. Please try resending OTP.';

      return res.status(200).json({ requireOtp: true, email: user.email, msg });
    }

    const roleName = user.role.name;
    const token = generateToken(user._id, roleName);

    await ensureFreePlan(user, roleName);
    await recordLogin(user);

    let employerCompanyName = null;
    let organizationSubscription = null;
    let organizationSubscriptionExpiry = null;

    const employerCompanyId = roleName === 'org_employee'
      ? user.employerCompany
      : (roleName === 'recruiter' && user.isTeamManaged) ? user.company : null;

    if (employerCompanyId) {
      const employer = await Company.findById(employerCompanyId).populate('subscription');
      organizationSubscription = employer?.subscription || null;
      organizationSubscriptionExpiry = employer?.subscriptionExpiry || null;
      employerCompanyName = employer?.name || null;
    }

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: roleName,
        avatar: user.avatar,
        coverPic: user.coverPic,
        profile: user.profile,
        savedJobs: user.savedJobs || [],
        subscription: user.subscription,
        subscriptionExpiry: user.subscriptionExpiry,
        organizationSubscription,
        organizationSubscriptionExpiry,
        downloadsUsed: user.downloadsUsed || 0,
        messagesUsed: user.messagesUsed || 0,
        counsellingSessionsUsed: user.counsellingSessionsUsed || 0,
        company: user.company || null,
        employerCompany: user.employerCompany || null,
        employerCompanyName,
        isTeamManaged: user.isTeamManaged || false,
      staff: roleName === 'subadmin' ? { role: user.staff?.role || null, permissions: user.staff?.permissions || [] } : null,
        isActiveSeat: user.isActiveSeat || false,
        hasCompanyAccess: hasCompanyAccess(user),
        purchasedFeatures: user.purchasedFeatures || [],
        hasInchargeDrives: await hasInchargeDrives(user._id),
        display_id: user.display_id,
        isPhoneVisible: user.isPhoneVisible,
      }
    });
  } catch (err) {
    console.error('Login Error:', err.message);
    res.status(500).json({ msg: GENERIC_SERVER_ERROR });
  }
};

// @desc    Close the most recent open session (activity/time-tracking)
// @route   POST /api/auth/logout
const logoutUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });

    const open = (user.sessionLogs || []).slice().reverse().find(s => !s.logoutAt);
    if (open) {
      open.logoutAt = new Date();
      open.durationMinutes = Math.max(0, Math.round((open.logoutAt - open.loginAt) / 60000));
    }
    user.lastLogoutAt = new Date();
    await user.save();

    res.json({ msg: 'Logged out' });
  } catch (err) {
    console.error('Logout Error:', err.message);
    res.status(500).json({ msg: err.message });
  }
};

// @desc    Forgot Password - Send OTP
// @route   POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
  try {
    const email = cleanEmail(req.body.email);
    const user = email ? await User.findOne({ email }) : null;

    // Same answer whether or not the account exists, so this can't be used to find registered emails.
    if (!user) {
      return res.json({ msg: 'If this email is registered, a password reset OTP has been sent' });
    }

    const otp = generateOTP();
    user.otp = otp;
    user.otpAttempts = 0;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const htmlContent = otpEmail({ title: 'Reset your password', name: user.name, otp, intro: 'You asked to reset your password. Use this code to confirm it is you.', safety: "If you didn't ask to reset your password, you can safely ignore this email; your password will not change. Never share this code with anyone." });

    const emailSent = await require('../utils/otpEvents').sendTracked(sendEmail, 'reset', user, { email, subject: 'Password Reset OTP - Velaivaaipu', html: htmlContent });

    if (!emailSent) {
      console.error('Forgot password email failed for user', user._id.toString());
    }

    res.json({ msg: 'If this email is registered, a password reset OTP has been sent' });
  } catch (err) {
    console.error('Forgot Password Error:', err.message);
    res.status(500).json({ msg: GENERIC_SERVER_ERROR });
  }
};

// @desc    Reset Password with OTP
// @route   POST /api/auth/reset-password
const resetPassword = async (req, res) => {
  try {
    const { otp, newPassword } = req.body;
    const email = cleanEmail(req.body.email);
    const user = email ? await User.findOne({ email }) : null;

    if (!user) {
      return res.status(400).json({ msg: 'Invalid or expired OTP' });
    }

    const otpStatus = await checkOtp(user, otp);
    if (otpStatus !== 'ok') return otpFailureResponse(res, otpStatus);

    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+={}\[\]:;"'<>,.?/\\|~`\-]).{6,}$/;
    if (typeof newPassword !== 'string' || !passwordRegex.test(newPassword)) {
      return res.status(400).json({
        msg: 'Password must be at least 6 characters long and include an uppercase letter, a number, and a special character.'
      });
    }

    // The new password must differ from the current one. The OTP is not used up, so they can try again.
    if (user.password && await bcrypt.compare(newPassword, user.password)) {
      return res.status(400).json({ msg: 'Your old password cannot be your new password. Please choose a different one.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    user.password = hashedPassword;
    user.otp = null;
    user.otpExpiry = null;
    user.otpAttempts = 0;
    await user.save();

    res.json({ msg: 'Password reset successful. You can now log in.' });
  } catch (err) {
    console.error('Reset Password Error:', err.message);
    res.status(500).json({ msg: GENERIC_SERVER_ERROR });
  }
};

// @desc    Get user profile
// @route   GET /api/auth/me
const getUserProfile = async (req, res) => {
  try {
    let user = await User.findById(req.user.id)
      .select('-password')
      .populate(['role', 'subscription', 'pendingCompanyInvite.company']);
    
    // If not found in User collection, check Admin collection
    if (!user) {
      const Admin = require('../models/Admin');
      const admin = await Admin.findById(req.user.id).select('-password');
      if (admin) {
        return res.json({
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role, // Admins have role string directly
          avatar: admin.profilePicture || '',
          admin_id: admin.admin_id,
          twoFactorAuth: admin.twoFactorAuth
        });
      }
      return res.status(404).json({ msg: 'User not found' });
    }

    const roleName = user.role.name;

    await ensureFreePlan(user, roleName);

    // Clear stale expiry for free/lifetime plans
    if (user.subscription && user.subscription.price === 0 && user.subscriptionExpiry) {
      user.subscriptionExpiry = null;
      await user.save();
    }

    let employerCompanyName = null;
    let organizationSubscription = null;
    let organizationSubscriptionExpiry = null;

    // org_employee resolves via employerCompany; a team-managed recruiter (delegated by an org
    // admin, distinguished from a solo recruiter by isTeamManaged) resolves via company instead.
    // This is kept fully separate from `subscription` (the user's own plan, governing their
    // personal capacity) — it's exposed only for org-shared features that key off the org's plan.
    const employerCompanyId = roleName === 'org_employee'
      ? user.employerCompany
      : (roleName === 'recruiter' && user.isTeamManaged) ? user.company : null;

    if (employerCompanyId) {
      const employer = await Company.findById(employerCompanyId).populate('subscription');
      organizationSubscription = employer?.subscription || null;
      organizationSubscriptionExpiry = employer?.subscriptionExpiry || null;
      employerCompanyName = employer?.name || null;
    }

    // A small summary for the employer notices (verification banner, first-steps checklist). Employers only.
    let companyStatus = null;
    if (['company', 'recruiter'].includes(roleName) && user.company) {
      const c = await Company.findById(user.company).select('name is_verified logo logo_url description').lean();
      if (c) companyStatus = { name: c.name || null, verified: !!c.is_verified, limitedTier: require('../utils/companyTier').isLimitedTier(user), hasLogo: !!(c.logo || c.logo_url), hasDescription: !!String(c.description || '').trim() };
    }

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      role: roleName,
      companyStatus,
      avatar: user.avatar,
      coverPic: user.coverPic,
      profile: user.profile,
      savedJobs: user.savedJobs || [],
      subscription: user.subscription,
      subscriptionExpiry: user.subscriptionExpiry,
      organizationSubscription,
      organizationSubscriptionExpiry,
      autoRenew: user.autoRenew || false,
      downloadsUsed: user.downloadsUsed || 0,
      searchUsed: user.searchUsed || 0,
      jobsUsed: user.jobsUsed || 0,
      messagesUsed: user.messagesUsed || 0,
      counsellingSessionsUsed: user.counsellingSessionsUsed || 0,
      company: user.company || null,
      employerCompany: user.employerCompany || null,
      employerCompanyName,
      pendingCompanyInvite: user.pendingCompanyInvite?.company ? user.pendingCompanyInvite : null,
      isTeamManaged: user.isTeamManaged || false,
      staff: roleName === 'subadmin' ? { role: user.staff?.role || null, permissions: user.staff?.permissions || [] } : null,
      isActiveSeat: user.isActiveSeat || false,
      hasCompanyAccess: hasCompanyAccess(user),
      teamPermissions: user.teamPermissions || [],
      purchasedFeatures: user.purchasedFeatures || [],
      hasInchargeDrives: await hasInchargeDrives(user._id),
      display_id: user.display_id,
      isPhoneVisible: user.isPhoneVisible,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Resend OTP
// @route   POST /api/auth/resend-otp
const resendOtp = async (req, res) => {
  try {
    const normalizedEmail = cleanEmail(req.body.email);

    const user = normalizedEmail ? await User.findOne({ email: normalizedEmail }) : null;
    if (!user) {
      return res.json({ msg: 'If this email is registered, a new OTP has been sent' });
    }

    if (user.isVerified) {
      return res.status(400).json({ msg: 'Account is already verified. Please login.' });
    }

    // A code that is still valid is sent again as it is (see utils/otpReuse.js), so a slow mail never leaves a dead code.
    const plan = require('../utils/otpReuse').planOtp(user, generateOTP);
    const otp = plan.otp;

    user.otp = otp;
    user.otpAttempts = plan.otpAttempts;
    user.otpExpiry = plan.otpExpiry;
    await user.save();

    const htmlContent = otpEmail({ title: 'Your new verification code', name: user.name, otp, intro: 'You asked for a new verification code. Use it to continue.' });

    const emailSent = await require('../utils/otpEvents').sendTracked(sendEmail, 'resend', user, {
      email: normalizedEmail,
      subject: 'New Verification Code - Velaivaaipu',
      html: htmlContent
    });

    if (!emailSent) {
      return res.json({ 
        msg: 'New OTP generated but email failed to send. Check the server console for the code.',
        emailSent: false 
      });
    }

    res.json({ msg: 'New OTP has been sent to your email.' });

  } catch (err) {
    console.error('Resend OTP Error:', err.message);
    res.status(500).json({ msg: 'Server error while resending OTP' });
  }
};

// @desc    Social Auth Callback (handle redirect)
const socialAuthCallback = async (req, res) => {
  const user = req.user;
  const frontend = process.env.FRONTEND_URL || 'http://localhost:5173';
  if (user.isAdminBlocked) {
    return res.redirect(`${frontend}/login?error=${encodeURIComponent('Account blocked')}`);
  }
  // The role must be populated, otherwise `role.name` is undefined and every social login
  // (including recruiters and colleges) would get a jobseeker token.
  if (!user.role || !user.role.name) await user.populate('role');
  const roleName = user.role?.name || 'jobseeker';
  // The browser gets a one-time code in the URL fragment (never sent to a server or logged) and swaps it for
  // the token and user at POST /api/auth/social-exchange.
  const code = issueSocialLoginCode(user._id);
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  res.redirect(`${frontendUrl}/social-auth-success#code=${code}`);
};

// @desc    Swap a one-time social login code for the session token and user
const socialExchange = async (req, res) => {
  try {
    const userId = consumeSocialLoginCode(req.body && req.body.code);
    if (!userId) return res.status(400).json({ msg: 'Login link expired. Please sign in again.' });
    const user = await User.findById(userId).populate('role');
    if (!user || user.isAdminBlocked) return res.status(400).json({ msg: 'Login link expired. Please sign in again.' });
    const roleName = user.role?.name || 'jobseeker';
    const token = generateToken(user._id, roleName);
    res.set('Cache-Control', 'no-store');
    res.json({
      token,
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
  } catch (err) {
    console.error('Social exchange error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @desc    Complete social profile (set role and password)
const completeSocialProfile = async (req, res) => {
  try {
    // The account comes from the signed-in token, never from the request body.
    const { role, password } = req.body;
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    if (!user.isSocialIncomplete) {
      return res.status(400).json({ msg: 'Profile already completed' });
    }

    if (!isSelfServeRole(role)) {
      return res.status(400).json({ msg: 'Invalid role specified' });
    }
    const roleDoc = await Role.findOne({ name: role });
    if (!roleDoc) {
      return res.status(400).json({ msg: 'Invalid role specified' });
    }

    // Password Validation: 6 chars, 1 capital, 1 number, 1 symbol
    const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+={}\[\]:;"'<>,.?/\\|~`\-]).{6,}$/;
    if (typeof password !== 'string' || !passwordRegex.test(password)) {
      return res.status(400).json({ 
        msg: 'Password must be at least 6 characters long and include an uppercase letter, a number, and a special character.' 
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.role = roleDoc._id;
    user.isSocialIncomplete = false;
    await user.save();

    sendWelcomeEmail(user, role).catch(() => {});

    notifyRoles({
      io: req.io,
      roles: ['admin', 'subadmin'],
      title: 'New user registered',
      message: `${user.name} completed registration as ${role}.`,
      type: 'user_registered',
      link: '/admin/users',
      metadata: { userId: user._id, role }
    }).catch(err => console.error('Social registration notification failed:', err.message));

    const populatedUser = await User.findById(userId).populate(['role', 'subscription']);
    const roleName = populatedUser.role.name;
    const token = generateToken(user._id, roleName);

    res.json({
      token,
      user: {
        id: populatedUser._id,
        name: populatedUser.name,
        email: populatedUser.email,
        role: roleName,
        avatar: populatedUser.avatar,
        coverPic: populatedUser.coverPic,
        profile: populatedUser.profile,
        savedJobs: populatedUser.savedJobs || [],
        subscription: populatedUser.subscription,
        subscriptionExpiry: populatedUser.subscriptionExpiry,
        downloadsUsed: populatedUser.downloadsUsed || 0,
        purchasedFeatures: populatedUser.purchasedFeatures || [],
        display_id: populatedUser.display_id,
        isPhoneVisible: populatedUser.isPhoneVisible,
      }
    });

  } catch (err) {
    console.error('Complete Social Profile Error:', err.message);
    res.status(500).json({ msg: err.message });
  }
};

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
  verifyOtp,
  forgotPassword,
  resetPassword,
  getUserProfile,
  resendOtp,
  socialAuthCallback,
  socialExchange,
  completeSocialProfile,
  generateToken,
  ensureFreePlan,
  recordLogin,
};
