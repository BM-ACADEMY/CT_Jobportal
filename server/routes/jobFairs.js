const express = require('express');
const router = express.Router();
const c = require('../controllers/jobFairController');
const ops = require('../controllers/fairOpsController');
const { verifyToken, authorizeRoles, optionalVerifyToken } = require('../middlewares/authMiddleware');
const { rateLimit } = require('../middlewares/rateLimit');
const { requireTeamPermission } = require('../middlewares/teamPermission');
const fairTeam = requireTeamPermission('walk_in_drives');

// Admin (fixed paths first so ':slug' does not swallow them)
router.get('/admin/all', verifyToken, authorizeRoles('admin'), c.adminList);
router.post('/admin', verifyToken, authorizeRoles('admin'), c.adminCreate);
// Steps 2 to 4 (Super Admin only). Fixed paths stay above '/admin/:id'.
router.post('/admin/from-notice', verifyToken, authorizeRoles('admin'), rateLimit({ windowMs: 3600000, max: 30 }), ops.fromNotice);
router.get('/admin/stall-price', verifyToken, authorizeRoles('admin'), ops.getStallPrice);
router.patch('/admin/stall-price', verifyToken, authorizeRoles('admin'), ops.setStallPrice);
router.patch('/admin/stalls/:stallId', verifyToken, authorizeRoles('admin'), ops.adminStallStatus);
router.get('/admin/:id/stalls', verifyToken, authorizeRoles('admin'), ops.adminStalls);
router.get('/admin/:id/checkin', verifyToken, authorizeRoles('admin'), ops.checkInList);
router.post('/admin/:id/checkin', verifyToken, authorizeRoles('admin'), ops.checkIn);
router.post('/admin/:id/send-mail', verifyToken, authorizeRoles('admin'), rateLimit({ windowMs: 3600000, max: 30 }), ops.sendMail);
router.get('/admin/:id/report', verifyToken, authorizeRoles('admin'), ops.fairReport);
router.patch('/admin/:id/outcome', verifyToken, authorizeRoles('admin'), ops.saveOutcome);
router.post('/admin/:id/send-report', verifyToken, authorizeRoles('admin'), rateLimit({ windowMs: 3600000, max: 20 }), ops.sendReport);
router.patch('/admin/:id', verifyToken, authorizeRoles('admin'), c.adminUpdate);

// Organisers (company or recruiter). Fixed paths above ':slug'.
router.post('/submit', verifyToken, authorizeRoles('company', 'recruiter'), fairTeam, rateLimit({ windowMs: 24 * 3600000, max: 5 }), c.submitFair);
router.get('/mine', verifyToken, authorizeRoles('company', 'recruiter'), fairTeam, c.myFairs);

// Public
router.get('/', c.listFairs);
router.get('/:slug', optionalVerifyToken, c.getFair);
router.get('/:slug/card.svg', c.fairCard);
router.get('/:slug/stall', verifyToken, authorizeRoles('company', 'recruiter'), fairTeam, ops.myStall);
router.post('/:slug/stall', verifyToken, authorizeRoles('company', 'recruiter'), fairTeam, rateLimit({ windowMs: 3600000, max: 20 }), ops.requestStall);
router.post('/:slug/going', verifyToken, rateLimit({ windowMs: 3600000, max: 60 }), c.toggleGoing);

module.exports = router;
