const { ensureOrgCompany, verifyLinkedCompany } = require('../utils/ensureOrgCompany');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getJwtSecret, TOKEN_TTL } = require('../config/jwt');
const Admin = require('../models/Admin');
const User = require('../models/User');
const Role = require('../models/Role');
const Company = require('../models/Company');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Payment = require('../models/Payment');
const Subscription = require('../models/Subscription');
const Review = require('../models/Review');
const WalkInDrive = require('../models/WalkInDrive');
const SponsorPayment = require('../models/SponsorPayment');
const CollegePackPayment = require('../models/CollegePackPayment');
const { manualPaymentRows, sponsorRows, packRows, sumRows } = require('../utils/manualIncome');
const { istDayStart } = require('../utils/istDay');
const sendEmail = require('../utils/sendEmail');
const { notifyUser } = require('../utils/inAppNotifications');
const { notifyJobClosedOrRemoved } = require('../utils/jobNotifications');
const { emailWrapper } = require('../utils/emailTemplates');
const { REVENUE_START, chartStart } = require('../utils/revenueWindow');
const { mergePlanTotals } = require('../utils/planTotals');
const { newOtp, hashOtp, twoFactorRequired, checkOtp, OTP_TTL_MS } = require('../utils/adminOtp');

const generateToken = (id, roleName) => {
  return jwt.sign(
    { id, role: roleName },
    getJwtSecret(),
    { expiresIn: TOKEN_TTL }
  );
};

// @desc    Authenticate admin & get token
// @route   POST /api/admin/login
const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const admin = await Admin.findOne({ email: email.toLowerCase() });
    if (!admin) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid Credentials' });
    }

    if (twoFactorRequired(admin)) {
      const otp = newOtp();
      if (!admin.twoFactorAuth) admin.twoFactorAuth = {};
      admin.twoFactorAuth.loginOtp = hashOtp(otp); // only the hash is stored (the email-change code uses its own fields)
      admin.twoFactorAuth.loginOtpExpires = new Date(Date.now() + OTP_TTL_MS);
      admin.twoFactorAuth.otpAttempts = 0;
      await admin.save();

      await sendEmail({
        email: admin.email,
        kind: 'code',
        subject: 'Admin Login Code',
        html: `<p>Your 6-digit admin login code is: <strong>${otp}</strong>. It expires in 10 minutes. If this was not you, change your password.</p>`
      });

      return res.json({ require2FA: true, adminId: admin._id });
    }

    const token = generateToken(admin._id, admin.role);
    admin.lastLogin = new Date();
    await admin.save();

    res.json({
      token,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        avatar: admin.profilePicture,
        admin_id: admin.admin_id,
        twoFactorAuth: { enabled: !!admin.twoFactorAuth?.enabled }
      }
    });
  } catch (err) {
    console.error('Admin Login Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Verify Admin OTP
// @route   POST /api/admin/login-verify-otp
const verifyAdminLoginOTP = async (req, res) => {
  try {
    const { adminId, otp } = req.body;

    const admin = await Admin.findById(adminId);
    if (!admin) {
      return res.status(400).json({ msg: 'Invalid Admin' });
    }

    const tf = admin.twoFactorAuth || {};
    const check = checkOtp({ storedHash: tf.loginOtp, expires: tf.loginOtpExpires, attempts: tf.otpAttempts || 0 }, otp);
    if (check.status !== 'ok') {
      if (check.status === 'wrong' || check.status === 'locked') {
        admin.twoFactorAuth.otpAttempts = check.nextAttempts;
        if (check.status === 'locked') { admin.twoFactorAuth.loginOtp = undefined; admin.twoFactorAuth.loginOtpExpires = undefined; }
        await admin.save();
      }
      const msg = check.status === 'locked' ? 'Too many wrong codes. Please log in again.' : 'Invalid or expired code';
      return res.status(400).json({ msg });
    }

    // Clear OTP
    admin.twoFactorAuth.loginOtp = undefined;
    admin.twoFactorAuth.loginOtpExpires = undefined;
    admin.twoFactorAuth.otpAttempts = 0;
    admin.lastLogin = new Date();
    await admin.save();

    const token = generateToken(admin._id, admin.role);

    res.json({
      token,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        avatar: admin.profilePicture,
        admin_id: admin.admin_id,
        twoFactorAuth: { enabled: !!admin.twoFactorAuth?.enabled }
      }
    });
  } catch (err) {
    console.error('Verify Admin OTP Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Get counts for dashboard
// @route   GET /api/admin/dashboard-stats
// Real counts of things waiting for an admin. A failed count shows 0 rather than breaking the page.
const countNeedsAction = async () => {
  const count = (model, filter) => model.countDocuments(filter).catch(() => 0);
  const [collegesPending, ticketsOpen, messagesNew, reviewsPending, requestsPending, jobsFlagged] = await Promise.all([
    count(require('../models/College'), { verificationStatus: 'pending', isTest: { $ne: true } }),
    count(require('../models/Ticket'), { status: { $in: ['open', 'in_progress'] } }),
    count(require('../models/ContactMessage'), { status: 'new' }),
    count(Review, { status: 'pending' }),
    count(require('../models/AdminRequest'), { status: 'pending' }),
    count(Job, { 'scamFlags.0': { $exists: true }, scamReviewed: { $ne: true }, status: { $ne: 'closed' } })
  ]);
  // The same numbers the Needs action page shows (V2-01), so the menu, the dashboard and the page agree.
  let inbox = null;
  try {
    const { summary } = await require('../utils/needsActionLoader').loadNeedsAction(new Date());
    inbox = { total: summary.total, overdue: summary.overdue, unassigned: summary.unassigned };
  } catch { /* the six counts above still work */ }
  return { collegesPending, ticketsOpen, messagesNew, reviewsPending, requestsPending, jobsFlagged, inbox };
};

// Small, cheap endpoint for the red count badges in the admin menu.
const getMenuCounts = async (req, res) => {
  try {
    res.json(await countNeedsAction());
  } catch (err) {
    res.status(500).json({ msg: 'Could not load the menu counts.' });
  }
};

const getDashboardStats = async (req, res) => {
  try {
    const userCount = await User.countDocuments();
    const companyCount = await Company.countDocuments();
    const jobCount = await Job.countDocuments();

    // Users split by role name (job seekers, recruiters, colleges, staff) so the total can be read honestly
    const roleRows = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
      { $lookup: { from: 'roles', localField: '_id', foreignField: '_id', as: 'r' } },
      { $project: { name: { $ifNull: [{ $arrayElemAt: ['$r.name', 0] }, 'other'] }, count: 1, _id: 0 } }
    ]);
    const usersByRole = {};
    roleRows.forEach(({ name, count }) => { usersByRole[name] = (usersByRole[name] || 0) + count; });

    // 1. Total Revenue (completed payments from launch day; earlier ones are test data)
    const revenueResult = await Payment.aggregate([
      { $match: { status: 'completed', createdAt: { $gte: REVENUE_START } } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const onlineRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

    // Money received by hand (walk-in drive plans and add-ons marked paid) is not a Razorpay payment, so it is added here
    const drives = await WalkInDrive.find({ $or: [{ paid: true }, { 'addons.paid': true }] }).select('plan paid paidAt addons').lean().catch(() => []);
    const sponsorPays = await SponsorPayment.find({ receivedAt: { $gte: REVENUE_START } }).select('amount receivedAt').lean().catch(() => []);
    const packPays = await CollegePackPayment.find({ receivedAt: { $gte: REVENUE_START } }).select('amount receivedAt').lean().catch(() => []);
    const manualRows = [...manualPaymentRows(drives, { from: REVENUE_START }), ...sponsorRows(sponsorPays, { from: REVENUE_START }), ...packRows(packPays, { from: REVENUE_START })];
    const manual = sumRows(manualRows);
    const totalRevenue = onlineRevenue + manual.total;

    // Today (India time): what changed since midnight
    const dayStart = istDayStart();
    const [newUsersToday, newJobsToday, applicationsToday] = await Promise.all([
      User.countDocuments({ createdAt: { $gte: dayStart } }).catch(() => 0),
      Job.countDocuments({ createdAt: { $gte: dayStart } }).catch(() => 0),
      Application.countDocuments({ createdAt: { $gte: dayStart } }).catch(() => 0)
    ]);

    // 2. Revenue Data (Last 4 months)
    const fourMonthsAgo = chartStart();

    const revenueDataResult = await Payment.aggregate([
      { 
        $match: { 
          status: 'completed',
          createdAt: { $gte: fourMonthsAgo }
        } 
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" }
          },
          revenue: { $sum: "$amount" }
        }
      }
    ]);

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    // Initialize array with last 4 months with 0 revenue
    const last4MonthsData = [];
    const currentDate = new Date();
    for (let i = 3; i >= 0; i--) {
      const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
      last4MonthsData.push({
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        name: months[d.getMonth()],
        revenue: 0
      });
    }

    // Merge actual data
    revenueDataResult.forEach(r => {
      const match = last4MonthsData.find(m => m.year === r._id.year && m.month === r._id.month);
      if (match) {
        match.revenue = r.revenue;
      }
    });
    manualRows.forEach(r => {
      if (!r.at) return;
      const match = last4MonthsData.find(m => m.year === r.at.getFullYear() && m.month === r.at.getMonth() + 1);
      if (match) match.revenue += r.total;
    });

    const revenueData = last4MonthsData.map(m => ({ name: m.name, revenue: m.revenue }));

    // 3. Subscription Count Pie Chart (Users per subscription)
    const subscriptionResult = await User.aggregate([
      { $match: { subscription: { $ne: null } } },
      { $group: { _id: "$subscription", count: { $sum: 1 } } },
      { 
        $lookup: {
          from: "subscriptions",
          localField: "_id",
          foreignField: "_id",
          as: "subDetails"
        }
      },
      { $unwind: "$subDetails" },
      { $project: { name: "$subDetails.name", value: "$count" } }
    ]);

    // One plan can appear several times (one row per plan document); show each plan name once
    const subscriptionMerged = mergePlanTotals(subscriptionResult);

    // Real counts of things waiting for an admin (shared with the sidebar badges).
    const { collegesPending, ticketsOpen, messagesNew, reviewsPending, requestsPending, jobsFlagged, inbox } = await countNeedsAction();

    res.json({
      users: userCount,
      companies: companyCount,
      jobs: jobCount,
      needsAction: { collegesPending, ticketsOpen, messagesNew, reviewsPending, requestsPending, jobsFlagged, inbox },
      usersByRole,
      totalRevenue,
      onlineRevenue,
      manualRevenue: { total: manual.total, count: manual.count },
      today: { newUsers: newUsersToday, newJobs: newJobsToday, applications: applicationsToday },
      revenueData,
      subscriptionData: subscriptionMerged
    });
  } catch (err) {
    console.error('Stats Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Get all users
// @route   GET /api/admin/users
const getUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    const filter = { isDeleted: { $ne: true } }; // deleted accounts keep an anonymised row (payments point at it); not listed

    if (role) {
      const roleDoc = await Role.findOne({ name: role });
      filter.role = roleDoc ? roleDoc._id : null;
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { display_id: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-password')
        .populate('role', 'name')
        .sort({ createdAt: -1 })
        .skip((parseInt(page) - 1) * parseInt(limit))
        .limit(parseInt(limit)),
      User.countDocuments(filter)
    ]);

    res.json({ users, total, page: parseInt(page), pages: Math.max(Math.ceil(total / parseInt(limit)), 1) });
  } catch (err) {
    console.error('Get Users Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Delete a user and everything that belongs to them (see utils/adminDeleteUser.js)
// @route   DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(String(req.params.id))) return res.status(400).json({ msg: 'Invalid user id' });
    const deletedUser = await User.findById(req.params.id).select('name email company avatar coverPic profile.resumeUrl profile.documents isDeleted').lean();
    if (!deletedUser || deletedUser.isDeleted) return res.status(404).json({ msg: 'User not found' });
    // An in-app notification would die with the account, so this one is email-only.
    if (deletedUser.email) {
      sendEmail({
        email: deletedUser.email,
        subject: 'Your Velaivaaipu account has been removed',
        html: emailWrapper('Account removed', `
          <p>Hi ${deletedUser.name || 'there'},</p>
          <p>Your Velaivaaipu account has been removed by an administrator. If you think this is a mistake, please contact our support team.</p>
        `)
      }).catch(() => {});
    }
    const { counts, keptCompanies } = await require('../utils/adminDeleteUser').purgeUserData(deletedUser);
    console.log(`Account deleted by admin ${req.user?.id}: ${deletedUser._id}`, JSON.stringify(counts));
    const kept = keptCompanies.length ? ' Their company was kept because other team members still use it.' : '';
    res.json({ msg: `User and their data deleted.${kept}`, counts });
  } catch (err) {
    console.error('Delete User Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Update user verification status
// @route   PUT /api/admin/users/:id/verification-status
const updateUserVerificationStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Pending', 'Verified', 'Rejected'].includes(status)) {
      return res.status(400).json({ msg: 'Invalid status' });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { profileVerificationStatus: status }, { new: true }).select('-password').populate('role', 'name');
    if (!user) return res.status(404).json({ msg: 'User not found' });
    if (status === 'Verified') {
      // Verified organizations must appear on the public Companies page.
      await ensureOrgCompany(user).catch(err => console.error('ensureOrgCompany failed:', err.message));
      if (['recruiter', 'company'].includes(user.role?.name)) {
        await verifyLinkedCompany(user, req.user && (req.user.id || req.user._id))
          .catch(err => console.error('verifyLinkedCompany failed:', err.message));
      }
    }
    if (status !== 'Pending') {
      notifyUser({
        io: req.io,
        recipientId: user._id,
        title: status === 'Verified' ? 'Profile verification completed' : 'Profile verification rejected',
        message: status === 'Verified'
          ? 'Your account has been verified successfully.'
          : 'Your verification was rejected. Please review your details and try again.',
        type: 'profile_verification',
        link: user.role?.name === 'college' ? '/college/settings' : user.role?.name === 'jobseeker' ? '/candidate/settings' : '/company/settings',
        metadata: { status }
      }).catch(err => console.error('User verification notification failed:', err.message));
    }
    res.json(user);
  } catch (err) {
    console.error('Update User Verification Status Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Get all companies
// @route   GET /api/admin/companies
const getCompanies = async (req, res) => {
  try {
    const companies = await Company.find().sort({ createdAt: -1 });
    res.json(companies);
  } catch (err) {
    console.error('Get Companies Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Delete a company
// @route   DELETE /api/admin/companies/:id
const deleteCompany = async (req, res) => {
  try {
    await Company.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Company deleted successfully' });
  } catch (err) {
    console.error('Delete Company Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Get all jobs
// @route   GET /api/admin/jobs
const getJobs = async (req, res) => {
  try {
    const { recruiter, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (recruiter) filter.recruiter = recruiter;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingCompanyIds = await Company.find({ name: regex }).distinct('_id');
      filter.$or = [{ title: regex }, { company: { $in: matchingCompanyIds } }];
    }

    const [jobs, total, activeCount, applicantsAgg] = await Promise.all([
      Job.find(filter)
        .populate('company')
        .populate('recruiter', 'name email')
        .sort({ createdAt: -1 })
        .skip((parseInt(page) - 1) * parseInt(limit))
        .limit(parseInt(limit)),
      Job.countDocuments(filter),
      Job.countDocuments({ ...filter, status: 'active' }),
      Job.aggregate([{ $match: filter }, { $group: { _id: null, sum: { $sum: { $ifNull: ['$applicantsCount', 0] } } } }])
    ]);

    res.json({
      jobs, total, page: parseInt(page), pages: Math.max(Math.ceil(total / parseInt(limit)), 1),
      stats: { total, active: activeCount, inactive: total - activeCount, totalApplicants: applicantsAgg[0]?.sum || 0 }
    });
  } catch (err) {
    console.error('Get Jobs Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Get user details
// @route   GET /api/admin/users/:id
const getUserDetails = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password')
      .populate('role', 'name')
      .populate('company');
    
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error('Get User Details Error:', err);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
};

// @desc    Get user applications
// @route   GET /api/admin/users/:id/applications
const getUserApplications = async (req, res) => {
  try {
    const applications = await Application.find({ applicant: req.params.id })
      .populate({
        path: 'job',
        select: 'title display_id location workMode jobType status',
        populate: {
          path: 'company',
          select: 'name logo_url'
        }
      })
      .sort({ createdAt: -1 });
    res.json(applications);
  } catch (err) {
    console.error('Get User Applications Error:', err);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
};

// @desc    Update user
// @route   PUT /api/admin/users/:id
const updateUser = async (req, res) => {
  try {
    const { name, email, role, profile, recruiterProfile, companyProfile } = req.body;
    
    // Check if role exists if it's being updated
    // For now, we assume role ID is passed correctly

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    user.name = name || user.name;
    user.email = email || user.email;
    if (role) user.role = role;
    
    // Update profiles safely
    if (profile) {
      Object.keys(profile).forEach(key => {
        if (profile[key] !== undefined) {
          user.profile[key] = profile[key];
        }
      });
    }
    if (recruiterProfile) {
      Object.keys(recruiterProfile).forEach(key => {
        if (recruiterProfile[key] !== undefined) {
          user.recruiterProfile[key] = recruiterProfile[key];
        }
      });
    }
    if (companyProfile) {
      Object.keys(companyProfile).forEach(key => {
        if (companyProfile[key] !== undefined) {
          user.companyProfile[key] = companyProfile[key];
        }
      });
    }

    await user.save();
    res.json(user);
  } catch (err) {
    console.error('Update User Error:', err);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
};

// @desc    Toggle block user
// @route   PATCH /api/admin/users/:id/block
const toggleBlockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    user.isAdminBlocked = !user.isAdminBlocked;
    await user.save();

    notifyUser({
      io: req.io,
      recipientId: user._id,
      title: user.isAdminBlocked ? 'Your account has been blocked' : 'Your account has been unblocked',
      message: user.isAdminBlocked
        ? 'An administrator has blocked your Velaivaaipu account. Please contact support if you think this is a mistake.'
        : 'An administrator has unblocked your Velaivaaipu account. You can log in and use the portal again.',
      type: 'account_status',
      metadata: { blocked: user.isAdminBlocked }
    }).catch(err => console.error('Account status notification failed:', err.message));

    res.json({ msg: `User ${user.isAdminBlocked ? 'blocked' : 'unblocked'} successfully`, isAdminBlocked: user.isAdminBlocked });
  } catch (err) {
    console.error('Block User Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Get all roles
// @route   GET /api/admin/roles
const getRoles = async (req, res) => {
  try {
    const roles = await Role.find();
    res.json(roles);
  } catch (err) {
    console.error('Get Roles Error:', err);
    res.status(500).json({ msg: 'Server Error', error: err.message });
  }
};

// @desc    Delete a job
// @route   DELETE /api/admin/jobs/:id
const deleteJob = async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).select('title recruiter company');
    if (job) {
      // Notify before deleting so the applicants can still be looked up.
      await notifyJobClosedOrRemoved({ io: req.io, job, actorId: req.user?.id, action: 'removed' })
        .catch(err => console.error('Job removed notification failed:', err.message));
    }
    await Job.findByIdAndDelete(req.params.id);
    res.json({ msg: 'Job deleted successfully' });
  } catch (err) {
    console.error('Delete Job Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Update Admin Profile
// @route   PUT /api/admin/profile
const updateAdminProfile = async (req, res) => {
  try {
    const { name, email, profilePicture } = req.body;
    const admin = await Admin.findById(req.user.id);
    
    if (!admin) return res.status(404).json({ msg: 'Admin not found' });
    
    if (name) admin.name = name;
    if (profilePicture) admin.profilePicture = profilePicture;
    
    if (email && email.toLowerCase() !== admin.email) {
      const existing = await Admin.findOne({ email: email.toLowerCase() });
      if (existing) return res.status(400).json({ msg: 'Email already in use' });
      
      const otp = Math.floor(1000 + Math.random() * 9000).toString();
      admin.pendingEmail = email.toLowerCase();
      
      if (!admin.twoFactorAuth) admin.twoFactorAuth = {};
      admin.twoFactorAuth.otp = otp;
      admin.twoFactorAuth.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
      
      await sendEmail({
        email: email.toLowerCase(),
        kind: 'code',
        subject: 'Admin Email Change OTP',
        html: `<p>Your 4-digit OTP to confirm email change is: <strong>${otp}</strong>. Expires in 10 mins.</p>`
      });
      
      await admin.save();
      return res.json({ msg: 'OTP sent to new email', requireEmailOTP: true });
    }
    
    await admin.save();
    res.json(admin);
  } catch (err) {
    console.error('Update Admin Profile Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Change Admin password
// @route   PATCH /api/admin/change-password
const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ msg: 'Current and new password are required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ msg: 'New password must be at least 8 characters' });
    }

    const admin = await Admin.findById(req.user.id);
    if (!admin) return res.status(404).json({ msg: 'Admin not found' });

    const isMatch = await bcrypt.compare(currentPassword, admin.password);
    if (!isMatch) return res.status(400).json({ msg: 'Current password is incorrect' });

    const salt = await bcrypt.genSalt(10);
    admin.password = await bcrypt.hash(newPassword, salt);
    await admin.save();

    res.json({ msg: 'Password updated successfully' });
  } catch (err) {
    console.error('Change Admin Password Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Verify Admin Email OTP
// @route   POST /api/admin/verify-email-otp
const verifyAdminEmailOTP = async (req, res) => {
  try {
    const { otp } = req.body;
    const admin = await Admin.findById(req.user.id);
    
    if (!admin || !admin.pendingEmail) return res.status(400).json({ msg: 'No pending email change' });
    if (!admin.twoFactorAuth || admin.twoFactorAuth.otp !== otp || admin.twoFactorAuth.otpExpires < new Date()) {
      return res.status(400).json({ msg: 'Invalid or expired OTP' });
    }
    
    admin.email = admin.pendingEmail;
    admin.pendingEmail = undefined;
    admin.twoFactorAuth.otp = undefined;
    admin.twoFactorAuth.otpExpires = undefined;
    await admin.save();
    
    res.json({ msg: 'Email updated successfully', admin });
  } catch (err) {
    console.error('Verify Admin Email OTP Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Toggle Admin 2FA
// @route   PATCH /api/admin/2fa
const toggleAdmin2FA = async (req, res) => {
  try {
    const admin = await Admin.findById(req.user.id);
    if (!admin) return res.status(404).json({ msg: 'Admin not found' });
    
    if (!admin.twoFactorAuth) admin.twoFactorAuth = { enabled: false };
    admin.twoFactorAuth.enabled = !admin.twoFactorAuth.enabled;
    admin.markModified('twoFactorAuth');
    await admin.save();
    
    res.json({ enabled: admin.twoFactorAuth.enabled, msg: `2FA ${admin.twoFactorAuth.enabled ? 'enabled' : 'disabled'}` });
  } catch (err) {
    console.error('Toggle Admin 2FA Error:', err.message);
    res.status(500).send('Server Error');
  }
};

// @desc    Extend a user's subscription (Admin only)
// @route   PATCH /api/admin/users/:id/extend-subscription
const extendSubscription = async (req, res) => {
  try {
    const { id } = req.params;
    const { days } = req.body;

    if (!days || isNaN(days) || days <= 0) {
      return res.status(400).json({ msg: 'Valid days count is required' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ msg: 'User not found' });
    }

    let currentExpiry = user.subscriptionExpiry ? new Date(user.subscriptionExpiry) : new Date();
    if (currentExpiry < new Date()) {
      currentExpiry = new Date();
    }

    currentExpiry.setDate(currentExpiry.getDate() + Number(days));
    user.subscriptionExpiry = currentExpiry;
    await user.save();

    res.json({ success: true, msg: `Subscription extended until ${currentExpiry.toLocaleDateString()}`, subscriptionExpiry: currentExpiry });
  } catch (err) {
    console.error('Extend Subscription Error:', err.message);
    res.status(500).send('Server Error');
  }
};

module.exports = {
  getMenuCounts,
  loginAdmin,
  getDashboardStats,
  getUsers,
  getUserDetails,
  updateUser,
  deleteUser,
  updateUserVerificationStatus,
  toggleBlockUser,
  getRoles,
  getCompanies,
  deleteCompany,
  getJobs,
  deleteJob,
  verifyAdminLoginOTP,
  updateAdminProfile,
  changeAdminPassword,
  verifyAdminEmailOTP,
  toggleAdmin2FA,
  getUserApplications,
  extendSubscription
};
