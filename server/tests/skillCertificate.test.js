const test = require('node:test');
const assert = require('node:assert/strict');
const c = require('../utils/skillCertificate');

test('code format and validation', () => {
  const code = c.generateSkillCertificateCode();
  assert.match(code, /^SK-[A-HJKMNP-Z2-9]{10}$/);
  assert.equal(c.isValidSkillCode(code), true);
  assert.equal(c.isValidSkillCode(code.toLowerCase()), true);
  assert.equal(c.isValidSkillCode('VV-ABCDEFGHJK'), false);
  assert.equal(c.isValidSkillCode('SK-0OIL1AAAAA'), false);
  assert.equal(c.isValidSkillCode(undefined), false);
});

test('bands: pass, merit, distinction', () => {
  assert.equal(c.bandFor(60), 'Pass'); assert.equal(c.bandFor(74), 'Pass');
  assert.equal(c.bandFor(75), 'Merit'); assert.equal(c.bandFor(89), 'Merit');
  assert.equal(c.bandFor(90), 'Distinction'); assert.equal(c.bandFor(100), 'Distinction');
});

test('first pass issues a code; a fail issues nothing', () => {
  const made = c.issueExtras({ existing: {}, fresh: { passed: true, percentage: 70, difficulty: 'easy' }, makeCode: () => 'SK-AAAAAAAAAA', now: new Date('2026-12-07') });
  assert.equal(made.certificateCode, 'SK-AAAAAAAAAA');
  assert.equal(made.certificate.percentage, 70);
  assert.equal(made.certificate.level, 'easy');
  assert.deepEqual(c.issueExtras({ existing: {}, fresh: { passed: false, percentage: 50 } }), {});
  assert.deepEqual(c.issueExtras({ existing: {}, fresh: { passed: true, percentage: 55 } }), {}); // below pass mark
});

test('a failed or lower retake never removes or downgrades the certificate', () => {
  const existing = { certificateCode: 'SK-AAAAAAAAAA', certificate: { percentage: 80, issuedAt: new Date('2026-12-01') } };
  assert.deepEqual(c.issueExtras({ existing, fresh: { passed: false, percentage: 40 } }), {});
  assert.deepEqual(c.issueExtras({ existing, fresh: { passed: true, percentage: 70 } }), {});
});

test('a higher pass keeps the same code and first issue date', () => {
  const existing = { certificateCode: 'SK-AAAAAAAAAA', certificate: { percentage: 65, issuedAt: new Date('2026-12-01') } };
  const up = c.issueExtras({ existing, fresh: { passed: true, percentage: 92, difficulty: 'hard' }, now: new Date('2026-12-09') });
  assert.equal(up.certificateCode, 'SK-AAAAAAAAAA');
  assert.equal(up.certificate.percentage, 92);
  assert.equal(up.certificate.issuedAt.toISOString().slice(0, 10), '2026-12-01');
});

test('public certificate shows name, skill, level, band and date; never the exact mark', () => {
  const cert = c.buildSkillCertificate({
    result: { skill: 'field-sales', certificateCode: 'SK-AAAAAAAAAA', certificate: { percentage: 82, level: 'medium', issuedAt: '2026-12-07T10:00:00Z' } },
    user: { name: 'Priya K' }, skillLabel: 'Field Sales', industry: 'Sales, retail and customer service',
  });
  assert.deepEqual(cert, { code: 'SK-AAAAAAAAAA', name: 'Priya K', skillKey: 'field-sales', skill: 'Field Sales', industry: 'Sales, retail and customer service', level: 'medium', band: 'Merit', issuedOn: '2026-12-07', photo: '' });
  assert.equal(JSON.stringify(cert).includes('82'), false);
  assert.equal(cert.photo, '');
});

test('photo shows only when the owner switched it on and has one', () => {
  const base = { skill: 'x', certificateCode: 'SK-AAAAAAAAAA', certificate: { percentage: 70 } };
  assert.equal(c.buildSkillCertificate({ result: { ...base, certificateShowPhoto: true }, user: { name: 'A', avatar: '/uploads/a.png' } }).photo, '/uploads/a.png');
  assert.equal(c.buildSkillCertificate({ result: { ...base, certificateShowPhoto: false }, user: { name: 'A', avatar: '/uploads/a.png' } }).photo, '');
  assert.equal(c.buildSkillCertificate({ result: { ...base }, user: { name: 'A', avatar: '/uploads/a.png' } }).photo, '');
  assert.equal(c.buildSkillCertificate({ result: { ...base, certificateShowPhoto: true }, user: { name: 'A', avatar: '' } }).photo, '');
});

test('no certificate without a code or below the pass mark', () => {
  assert.equal(c.buildSkillCertificate({ result: { skill: 'x' }, user: { name: 'A' } }), null);
  assert.equal(c.buildSkillCertificate({ result: { skill: 'x', certificateCode: 'SK-AAAAAAAAAA', certificate: { percentage: 40 } }, user: { name: 'A' } }), null);
  assert.equal(c.buildSkillCertificate({ result: null }), null);
});

test('skill label falls back to a readable title', () => {
  const cert = c.buildSkillCertificate({ result: { skill: 'sales-basics', certificateCode: 'SK-AAAAAAAAAA', certificate: { percentage: 61 } }, user: { name: 'A' } });
  assert.equal(cert.skill, 'Sales Basics');
});
