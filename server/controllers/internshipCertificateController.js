// Internship completion certificate. Models are required lazily so this file loads without a database driver.
const { isValidCode, buildCertificate, certificateUrl } = require('../utils/internshipCertificate');

const load = async (query) => {
  const Application = require('../models/Application');
  const app = await Application.findOne(query)
    .select('status createdAt completedAt certificateCode applicant job')
    .populate('applicant', 'name')
    .populate({ path: 'job', select: 'title jobType company', populate: { path: 'company', select: 'name' } })
    .lean();
  if (!app || !app.job || app.job.jobType !== 'Internship') return null;
  const cert = buildCertificate({ application: app, applicant: app.applicant, job: app.job, company: app.job.company, college: await loadCollege(app.applicant?._id) });
  if (!cert) return null;
  // QR to the public check page, so a printed copy can be verified by scanning.
  try {
    cert.verifyUrl = certificateUrl(cert.code);
    cert.qr = await require('qrcode').toDataURL(cert.verifyUrl, { width: 240, margin: 1, color: { dark: '#0B1F3A', light: '#FFFFFF' } });
  } catch (err) { console.error('Certificate QR error:', err.message); }
  return cert;
};

// The student's college record (if they belong to a partner college). Never throws: a certificate still works without it.
const loadCollege = async (userId) => {
  if (!userId) return null;
  try {
    const CollegeStudent = require('../models/CollegeStudent');
    const cs = await CollegeStudent.findOne({ user: userId }).select('college department batchYear')
      .populate('college', 'name university logo logoApproved').sort({ createdAt: -1 }).lean();
    if (!cs?.college) return null;
    return { ...cs.college, department: cs.department, batchYear: cs.batchYear };
  } catch (err) { console.error('Certificate college error:', err.message); return null; }
};

// GET /api/certificates/verify/:code  (public). Only the certificate's own facts; 404 for anything else.
const verifyCertificate = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!isValidCode(code)) return res.status(404).json({ valid: false, msg: 'Certificate not found' });
    const cert = await load({ certificateCode: code });
    if (!cert) return res.status(404).json({ valid: false, msg: 'Certificate not found' });
    res.set('Cache-Control', 'no-store');
    return res.json({ valid: true, certificate: cert });
  } catch (err) {
    console.error('Verify certificate error:', err.message);
    return res.status(500).json({ msg: 'Server error' });
  }
};

// GET /api/certificates/mine/:applicationId  (the student who did the internship)
const myCertificate = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    if (!mongoose.isValidObjectId(req.params.applicationId)) return res.status(404).json({ msg: 'Certificate not found' });
    const cert = await load({ _id: req.params.applicationId, applicant: req.user.id });
    if (!cert) return res.status(404).json({ msg: 'Certificate not found' });
    return res.json({ certificate: cert });
  } catch (err) {
    console.error('My certificate error:', err.message);
    return res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { verifyCertificate, myCertificate };
