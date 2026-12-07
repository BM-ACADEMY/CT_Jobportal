// Public check of a skill test certificate. Models are required lazily so this file loads without a database driver.
const { isValidSkillCode, buildSkillCertificate } = require('../utils/skillCertificate');

// GET /api/certificates/skill/:code  (public). Only the certificate's own facts; 404 for anything else.
const verifySkillCertificate = async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!isValidSkillCode(code)) return res.status(404).json({ valid: false, msg: 'Certificate not found' });
    const SkillTestResult = require('../models/SkillTestResult');
    const result = await SkillTestResult.findOne({ certificateCode: code }).populate('user', 'name').lean();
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

module.exports = { verifySkillCertificate };
