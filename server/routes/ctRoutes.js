// CT (our manpower brand) panels for Telecaller staff and admin. Every route needs sign-in and one of the CT permissions.
// Read the checklist in the PR before changing anything here: staff-only, no export, every view logged.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middlewares/authMiddleware');
const { requireAdminOr } = require('../middlewares/staffPermission');
const recruitment = require('../controllers/ctRecruitmentController');

router.use(verifyToken);

// CT Recruitment: read-only
router.get('/applications', requireAdminOr('ct_recruitment_view'), recruitment.listApplications);
router.get('/applications/:id/resume', requireAdminOr('ct_recruitment_view'), recruitment.resumeLink);

module.exports = router;
