const express = require('express');
const router = express.Router();
const { 
  updateProfile, 
  uploadResume, 
  uploadImage, 
  toggleSaveJob, 
  getSavedJobs, 
  toggleHideJob, 
  getHiddenJobs, 
  getPublicProfile, 
  toggleBlockEntity, 
  trackProfileView, 
  getProfileViewers, 
  updateAutoRenew, 
  searchUser, 
  generateAIResume, 
  analyzeResume, 
  acceptCompanyInvite, 
  declineCompanyInvite,
  uploadDocuments,
  updateDocument,
  deleteDocument,
  deleteMyAccount
} = require('../controllers/userController');
const { setWhatsAppOptIn, getReferrals } = require('../controllers/whatsappReferralController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { aiDailyCap } = require('../middlewares/aiDailyCap');
const { freeAiLimit } = require('../middlewares/freeAiLimit');
const upload = require('../middleware/upload');

// All user routes require authentication
router.use(verifyToken);
router.delete('/me', deleteMyAccount);

router.post('/generate-resume', freeAiLimit('resume_build'), aiDailyCap('other'), generateAIResume);
router.post('/analyze-resume', freeAiLimit('resume_check'), aiDailyCap('other'), upload.single('resume'), analyzeResume);
router.post('/resume-prefill', aiDailyCap('other'), (req, res, next) => {
  const m = require('multer')({ storage: require('multer').memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } }).single('resume');
  m(req, res, (err) => (err ? res.status(400).json({ msg: err.code === 'LIMIT_FILE_SIZE' ? 'That file is too big. Please use a PDF under 2 MB.' : 'Could not read that upload.' }) : next()));
}, require('../controllers/resumePrefillController').resumePrefill);
router.put('/profile', updateProfile);
router.put('/whatsapp-optin', setWhatsAppOptIn);
router.get('/free-ai-status', require('../controllers/freeAiController').myStatus);
router.put('/brand-consent', require('../controllers/brandLeadController').setBrandConsent);
router.get('/brand-consent', require('../controllers/brandLeadController').getBrandConsent);
router.get('/referrals', getReferrals);
router.post('/resume', upload.single('resume'), uploadResume);
router.post('/documents', upload.array('documents', 20), upload.convertImagesToWebp, uploadDocuments);
router.put('/documents/:docId', updateDocument);
router.delete('/documents/:docId', deleteDocument);
router.post('/upload-image', upload.single('image'), upload.convertImagesToWebp, uploadImage);
router.post('/save-job/:jobId', toggleSaveJob);
router.get('/saved-jobs', getSavedJobs);
router.post('/hide-job/:jobId', toggleHideJob);
router.get('/hidden-jobs', getHiddenJobs);
router.get('/profile/:id', getPublicProfile);
router.post('/block/:id', toggleBlockEntity);
router.post('/profile/:id/view', trackProfileView);
router.get('/profile/viewers', getProfileViewers);
router.patch('/auto-renew', updateAutoRenew);
router.get('/search', searchUser);

router.post('/accept-company-invite', acceptCompanyInvite);
router.post('/decline-company-invite', declineCompanyInvite);

module.exports = router;
