// Public check of a skill test certificate. Models are required lazily so this file loads without a database driver.
const { isValidSkillCode, buildSkillCertificate } = require('../utils/skillCertificate');

// GET /api/certificates/skill/:code  (public). Only the certificate's own facts; 404 for anything else.
const verifySkillCertificate = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!isValidSkillCode(code)) return res.status(404).json({ valid: false, msg: 'Certificate not found' });
    const SkillTestResult = require('../models/SkillTestResult');
    const result = await SkillTestResult.findOne({ certificateCode: code }).populate('user', 'name avatar').lean();
    const { getFreeSkill } = require('../config/freeSkills');
    const info = result ? getFreeSkill(result.skill) : null;
    const cert = result && buildSkillCertificate({ result, user: result.user, skillLabel: info?.label, industry: info?.industry });
    if (!cert) return res.status(404).json({ valid: false, msg: 'Certificate not found' });
    res.set('Cache-Control', 'no-store');
    return res.json({ valid: true, certificate: cert });
  } catch (err) {
    console.error('Verify skill certificate error:', err.message);
    return res.status(500).json({ msg: 'Server error' });
  }
};

// PUT /api/skill-tests/certificate-photo  { skill, show }  (the job seeker whose certificate it is)
const setCertificatePhoto = async (req, res) => {
  try {
    const skill = String((req.body && req.body.skill) || '').trim().toLowerCase();
    if (!skill) return res.status(400).json({ msg: 'Skill is required' });
    const SkillTestResult = require('../models/SkillTestResult');
    const r = await SkillTestResult.findOneAndUpdate(
      { user: req.user.id, skill, certificateCode: { $exists: true } },
      { certificateShowPhoto: req.body.show === true },
      { new: true }
    );
    if (!r) return res.status(404).json({ msg: 'Certificate not found' });
    res.json({ show: r.certificateShowPhoto === true });
  } catch (err) {
    console.error('Certificate photo error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { verifySkillCertificate, setCertificatePhoto };
