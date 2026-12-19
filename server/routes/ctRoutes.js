// CT (our manpower brand) panels for Telecaller staff and admin. Every route needs sign-in and one of the CT permissions.
// Read the checklist in the PR before changing anything here: staff-only, no export, every view logged.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middlewares/authMiddleware');
const { requireAdminOr } = require('../middlewares/staffPermission');
const recruitment = require('../controllers/ctRecruitmentController');
const requirement = require('../controllers/ctRequirementController');
const matcher = require('../controllers/ctMatchController');
const shortlist = require('../controllers/ctShortlistController');

router.use(verifyToken);

// CT Recruitment: read-only
router.get('/applications', requireAdminOr('ct_recruitment_view'), recruitment.listApplications);
router.get('/applications/:id/resume', requireAdminOr('ct_recruitment_view'), recruitment.resumeLink);

// CT Requirement: records the telecallers work on. No delete route.
router.get('/requirements', requireAdminOr('ct_requirement_manage'), requirement.list);
router.get('/requirements/:id', requireAdminOr('ct_requirement_manage'), requirement.getOne);
router.post('/requirements', requireAdminOr('ct_requirement_manage'), requirement.create);
router.patch('/requirements/:id', requireAdminOr('ct_requirement_manage'), requirement.update);
router.patch('/requirements/:id/status', requireAdminOr('ct_requirement_manage'), requirement.setStatus);

// Resume match: read-only search of job seeker profiles. No export.
router.get('/match', requireAdminOr('ct_requirement_manage'), matcher.match);

// Shortlist (inside a requirement). Removing a shortlist entry is the only DELETE in this file.
router.get('/requirements/:id/shortlist', requireAdminOr('ct_requirement_manage'), shortlist.list);
router.post('/requirements/:id/shortlist', requireAdminOr('ct_requirement_manage'), shortlist.add);
router.delete('/requirements/:id/shortlist/:candidateId', requireAdminOr('ct_requirement_manage'), shortlist.remove);
router.get('/candidates/:userId/resume', requireAdminOr('ct_requirement_manage'), shortlist.resumeLink);

module.exports = router;
