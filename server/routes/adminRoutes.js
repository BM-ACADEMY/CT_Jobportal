const express = require('express');
const router = express.Router();
const {
  loginAdmin,
  getDashboardStats,
  getMenuCounts,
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
} = require('../controllers/adminController');
const { verifyToken, authorizeRoles } = require('../middlewares/authMiddleware');
const { requireAdminOr } = require('../middlewares/staffPermission');
const { listStaff, addStaff, updateStaff, removeStaff } = require('../controllers/staffController');
const { listJobLimits, grantJobLimits } = require('../controllers/adminJobLimitController');
const { getUserPlan, updateUserPlan } = require('../controllers/adminUserPlanController');

// Public route for admin login
const { rateLimit: adminRateLimit } = require('../middlewares/rateLimit');
router.post('/login', adminRateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many login attempts. Please wait a few minutes.' }), loginAdmin);
router.post('/login-verify-otp', adminRateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many attempts. Please wait a few minutes.' }), verifyAdminLoginOTP);

// An invited admin sets their own password with the one-time link from the invite mail (see controllers/adminInviteController.js).
router.post('/set-password', adminRateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many attempts. Please wait a few minutes.' }), require('../controllers/adminInviteController').setPassword);

// Protected routes (Admin only)
router.use(verifyToken);

// Staff with users_view (support role) may READ users; everything from the gate below on is admin-only.
router.get('/users', requireAdminOr('users_view'), getUsers);
router.get('/users/:id', requireAdminOr('users_view'), getUserDetails);
router.get('/users/:id/applications', requireAdminOr('users_view'), getUserApplications);
router.get('/roles', requireAdminOr('users_view'), getRoles);
// Staff with the whatsapp_inbox permission (Sales role) use the WhatsApp inbox; admins always can.
router.get('/whatsapp', requireAdminOr('whatsapp_inbox'), require('../controllers/whatsappInboxController').getInbox);
router.post('/whatsapp/reply', requireAdminOr('whatsapp_inbox'), require('../controllers/whatsappInboxController').replyToThread);
router.put('/whatsapp/:phone/done', requireAdminOr('whatsapp_inbox'), require('../controllers/whatsappInboxController').markDone);
// Staff and admins: the Needs-action items they own (staff home page).
router.get('/needs-action/mine', authorizeRoles('admin', 'subadmin'), require('../controllers/needsActionController').getMyItems);

router.use(authorizeRoles('admin'));

// V2-22 second admin: page-by-page access. me/request for every admin; the rest Owner-only (also checked in the controller).
const pageAccess = require('../controllers/pageAccessController');
router.get('/page-access/me', pageAccess.getMine);
router.post('/page-access/request', pageAccess.requestAccess);
router.get('/page-access/requests', pageAccess.listRequests);
router.post('/page-access/requests/:id/decide', pageAccess.decideRequest);
router.get('/page-access/admins/:adminId', pageAccess.getAdminAccess);
router.put('/page-access/admins/:adminId', pageAccess.setAdminAccess);

// Employers' active-job limits: see them and raise them without a payment (Super Admin only).
// Business advisor: weekly numbers, AI notes and ideas (Super Admin only).
router.get('/college-funnel', require('../controllers/collegeFunnelController').getCollegeFunnel);
router.get('/student-pack-info', require('../controllers/collegePackController').packInfo);
router.post('/colleges/:id/student-pack', require('../controllers/collegePackController').recordPack);
router.get('/activity', require('../controllers/activityController').getActivity);
router.get('/applications', require('../controllers/adminApplicationsController').listApplications);
// Other full admins: list, invite by email, resend the invite, remove (Super Admin only).
router.get('/admins', require('../controllers/adminInviteController').listAdmins);
router.post('/admins', require('../controllers/adminInviteController').inviteAdmin);
router.post('/admins/:id/resend-invite', require('../controllers/adminInviteController').resendInvite);
router.delete('/admins/:id', require('../controllers/adminInviteController').removeAdmin);
// Government jobs watcher: official pages checked daily, new notices wait here for approval.
router.get('/fair-organisers', require('../controllers/fairOrganiserController').list);
router.post('/fair-organisers', require('../controllers/fairOrganiserController').create);
router.patch('/fair-organisers/:id', require('../controllers/fairOrganiserController').update);
router.get('/govt-notices', require('../controllers/govtNoticeController').overview);
router.post('/govt-notices/sources', require('../controllers/govtNoticeController').addSource);
router.patch('/govt-notices/sources/:id', require('../controllers/govtNoticeController').setSource);
router.patch('/govt-notices/:id', require('../controllers/govtNoticeController').setNotice);
router.get('/otp-stats', require('../controllers/otpStatsController').getOtpStats);
router.get('/email-report', require('../controllers/emailReportController').getEmailReport);
router.get('/email-report/by-type', require('../controllers/emailReportController').getEmailCountsByType);
router.get('/free-ai', require('../controllers/freeAiController').adminSummary);
router.get('/growth/sources', require('../controllers/growthController').getSources);
router.get('/brand-leads', require('../controllers/brandLeadController').listBrandLeads);
router.patch('/brand-leads/:userId', require('../controllers/brandLeadController').updateBrandLead);
router.patch('/jobs/:id/hide', require('../controllers/visibilityController').hideJob);
router.patch('/companies/:id/hide', require('../controllers/visibilityController').hideCompany);
router.get('/services-overview', require('../controllers/adminServicesController').getServicesOverview);
// Duplicate colleges: list and merge (Super Admin only; the controller checks the role again).
router.get('/college-duplicates', require('../controllers/collegeMergeController').listDuplicates);
router.post('/colleges/merge', require('../controllers/collegeMergeController').merge);
// Balance board: live jobs against job seekers by field of work (Super Admin only).
router.get('/balance-board', require('../controllers/balanceBoardController').getBalanceBoard);
router.get('/advisor', require('../controllers/advisorController').getAdvisor);
router.post('/advisor/generate', require('../controllers/advisorController').generate);
router.post('/advisor/ask', require('../controllers/advisorController').ask);
router.post('/advisor/ideas/:id', require('../controllers/advisorController').setIdeaStatus);
// Walk-in drives: approve, reject and mark paid by hand (Super Admin only; no Razorpay).
router.get('/drives', require('../controllers/walkInDriveController').adminListDrives);
router.post('/drives/:id/review', require('../controllers/walkInDriveController').reviewDrive);
router.post('/drives/:id/mark-paid', require('../controllers/walkInDriveController').markPaid);
router.get('/drives/organisers', require('../controllers/walkInDriveController').adminOrganisers);
router.post('/drives/create', require('../controllers/walkInDriveController').adminCreateDrive);
router.get('/skill-tests', require('../controllers/skillTestAdminController').getSkillTestSummary);
router.get('/job-limits', listJobLimits);
router.post('/job-limits/grant', grantJobLimits);

// One person's plan benefits and validity (counts, switches, end date): see utils/planEntitlements.js. Super Admin only.
router.get('/users/:id/plan', getUserPlan);
router.patch('/users/:id/plan', updateUserPlan);

// Staff accounts (support, counsellor, college verifier): Super Admin only.
router.get('/staff', listStaff);
router.post('/staff', addStaff);
router.put('/staff/:id', updateStaff);
router.delete('/staff/:id', removeStaff);

router.get('/dashboard-stats', getDashboardStats);
router.get('/menu-counts', getMenuCounts);
router.get('/recommendations/summary', require('../controllers/recommendationController').getSummary);

// AI agents panel: status, pause/resume, monthly AI limit
router.get('/agents', require('../controllers/agentsController').overview);
router.get('/agents/results', require('../controllers/agentsController').results);
router.put('/agents/budget', require('../controllers/agentsController').setBudget);
router.put('/agents/:key/paused', require('../controllers/agentsController').setPaused);

// Autopilot agents (API only): daily post drafts, flagged jobs, college enquiry replies and demo booking
router.get('/daily-posts', require('../controllers/autopilotController').listPosts);
router.put('/daily-posts/:id', require('../controllers/autopilotController').updatePost);
router.get('/autopilot/flagged', require('../controllers/autopilotController').flaggedJobs);
router.post('/colleges/:id/trial', require('../controllers/autopilotController').startTrial);
router.post('/outreach/prospects', require('../controllers/autopilotController').importProspects);
router.get('/outreach', require('../controllers/autopilotController').outreachList);
router.put('/outreach/:id/replied', require('../controllers/autopilotController').outreachReplied);
router.get('/autopilot/enquiries', require('../controllers/autopilotController').enquiries);
router.put('/autopilot/enquiries/:id/demo', require('../controllers/autopilotController').bookDemo);

// Admin Settings
router.put('/profile', updateAdminProfile);
router.patch('/change-password', changeAdminPassword);
router.post('/verify-email-otp', verifyAdminEmailOTP);
router.patch('/2fa', toggleAdmin2FA);

router.patch('/users/:id/extend-subscription', extendSubscription);
router.put('/users/:id', updateUser);
router.put('/users/:id/verification-status', updateUserVerificationStatus);
router.delete('/users/:id', deleteUser);
router.patch('/users/:id/block', toggleBlockUser);
// Below the admin-only gate: staff (support) can read users but cannot verify emails.
router.patch('/users/:id/verify-email', require('../controllers/adminVerifyEmailController').verifyUserEmail);

router.get('/companies', getCompanies);
router.delete('/companies/:id', deleteCompany);
router.patch('/companies/:id/logo-approval', require('../controllers/logoController').approveCompanyLogo);
router.patch('/colleges/:id/logo', require('../controllers/logoController').setCollegeLogo);
router.patch('/companies/:id/verify', require('../controllers/companyVerificationController').setCompanyVerified);
router.patch('/companies/:id/verified-by-call', require('../controllers/companyVerificationController').setVerifiedByCall);
router.get('/company-proofs', require('../controllers/companyProofController').listProofs);
router.post('/company-proofs/:id/approve', require('../controllers/companyProofController').approveProof);
router.post('/company-proofs/:id/reject', require('../controllers/companyProofController').rejectProof);

router.get('/spend', require('../controllers/spendController').getSpend);
router.post('/spend', require('../controllers/spendController').addSpend);
router.patch('/spend/:id/void', require('../controllers/spendController').voidSpend);
const blogCtl = require('../controllers/blogController');
const blogImageUpload = require('multer')({ storage: require('multer').memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 }, fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)) });
router.get('/blog-posts', blogCtl.listAdmin);
router.post('/blog-posts', blogCtl.createPost);
router.get('/blog-posts/:id', blogCtl.getAdmin);
router.put('/blog-posts/:id', blogCtl.updatePost);
router.delete('/blog-posts/:id', blogCtl.deletePost);
router.post('/blog-images', blogImageUpload.single('image'), blogCtl.uploadImage);
router.get('/needs-action', require('../controllers/needsActionController').getNeedsAction);
router.put('/needs-action/assign', require('../controllers/needsActionController').assignItem);
router.put('/needs-action/rules', require('../controllers/needsActionController').setRule);
router.get('/jobs', getJobs);
router.get('/external-jobs', require('../controllers/externalJobController').listExternalJobs);
router.get('/users/:id/usage', require('../controllers/adminUserUsageController').getUserUsage);
router.post('/external-jobs', require('../controllers/externalJobController').createExternalJob);
router.patch('/external-jobs/:id', require('../controllers/externalJobController').updateExternalDraft);
router.post('/external-jobs/:id/publish', require('../controllers/externalJobController').publishExternalJob);
router.delete('/external-jobs/:id', require('../controllers/externalJobController').deleteExternalDraft);
router.patch('/jobs/:id/scam-review', require('../controllers/jobScamReviewController').setJobScamReviewed);
router.delete('/jobs/:id', deleteJob);
router.post('/jobs/:id/sponsor', require('../controllers/jobPromotionController').sponsorJob);
router.post('/jobs/:id/unsponsor', require('../controllers/jobPromotionController').unsponsorJob);
router.post('/jobs/:id/urgent', require('../controllers/jobPromotionController').urgentJob);

module.exports = router;
