// Skill test certificate: pure functions (no database), so they load and test without mongoose.
const crypto = require('crypto');

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L
const CODE_RE = /^SK-[A-HJKMNP-Z2-9]{10}$/;
const PASS_PERCENT = 60;

const generateSkillCertificateCode = (randomBytes = crypto.randomBytes) => {
  const bytes = randomBytes(10);
  let out = '';
  for (let i = 0; i < 10; i++) out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return `SK-${out}`;
};
const isValidSkillCode = (code) => CODE_RE.test(String(code || '').trim().toUpperCase());

// The certificate shows a band, never the exact mark.
const bandFor = (pct) => (pct >= 90 ? 'Distinction' : pct >= 75 ? 'Merit' : 'Pass');

const titleCase = (s) => String(s || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// What to save on the result after a save. Returns {} when nothing should change.
// existing = { certificateCode, certificate: {percentage} }; fresh = { passed, percentage, difficulty }.
const issueExtras = ({ existing, fresh, now = new Date(), makeCode = generateSkillCertificateCode }) => {
  if (!fresh || !fresh.passed || !(fresh.percentage >= PASS_PERCENT)) return {};
  const had = existing && existing.certificateCode;
  const better = !had || !(existing.certificate && existing.certificate.percentage >= fresh.percentage);
  if (!better) return {};
  return {
    certificateCode: had ? existing.certificateCode : makeCode(),
    certificate: { percentage: fresh.percentage, level: fresh.difficulty || 'medium', issuedAt: (existing && existing.certificate && existing.certificate.issuedAt) || now },
  };
};

const asDate = (d) => (d && !Number.isNaN(new Date(d).getTime()) ? new Date(d).toISOString().slice(0, 10) : null);

// The only things the public sees. Anything missing is left out rather than guessed.
const buildSkillCertificate = ({ result, user, skillLabel, industry }) => {
  if (!result || !result.certificateCode || !result.certificate || !(result.certificate.percentage >= PASS_PERCENT)) return null;
  return {
    code: result.certificateCode,
    name: (user && user.name) || '',
    skillKey: result.skill || '',
    skill: skillLabel || titleCase(result.skill),
    industry: industry || '',
    level: result.certificate.level || 'medium',
    band: bandFor(result.certificate.percentage),
    issuedOn: asDate(result.certificate.issuedAt),
    // Only when the owner switched it on and has a photo.
    photo: result.certificateShowPhoto === true && user && user.avatar ? user.avatar : '',
  };
};

module.exports = { PASS_PERCENT, generateSkillCertificateCode, isValidSkillCode, bandFor, titleCase, issueExtras, buildSkillCertificate };
