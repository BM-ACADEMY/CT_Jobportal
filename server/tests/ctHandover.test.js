'use strict';
// CT panels (task 8): checks that hold across all of the CT code. Static, no database.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SRV = path.join(__dirname, '..');
const ctFiles = [
  'controllers/ctRecruitmentController.js', 'controllers/ctRequirementController.js', 'controllers/ctMatchController.js',
  'controllers/ctShortlistController.js', 'routes/ctRoutes.js', 'utils/ctAccessLog.js', 'models/CtRequirement.js', 'models/CtShortlist.js',
];
const read = (f) => fs.readFileSync(path.join(SRV, f), 'utf8');
const strip = (s) => s.replace(/\/\/.*$/gm, '');

describe('CT code as a whole', () => {
  it('touches nothing about payments, plans, GST, Razorpay, sign-in, OTP or env values', () => {
    for (const f of ctFiles) {
      const code = strip(read(f));
      assert.ok(!/razorpay|payment|gst|\botp\b|process\.env|jwt\.sign|bcrypt|plan(Price|s)\b/i.test(code), f);
    }
  });
  it('every CT route has sign-in (router.use(verifyToken)) and a CT permission gate', () => {
    const src = read('routes/ctRoutes.js');
    assert.match(src, /router\.use\(verifyToken\)/);
    const routes = [...src.matchAll(/router\.(\w+)\('([^']+)'([^\n]*)/g)];
    assert.ok(routes.length >= 12, `found ${routes.length}`);
    for (const [, verb, p, rest] of routes) {
      assert.match(rest, /requireAdminOr\('ct_(recruitment_view|requirement_manage)'\)/, `${verb} ${p}`);
    }
  });
  it('the recruitment routes use ct_recruitment_view; all others use ct_requirement_manage', () => {
    const src = read('routes/ctRoutes.js');
    for (const [, , p, rest] of [...src.matchAll(/router\.(\w+)\('([^']+)'([^\n]*)/g)]) {
      const want = p.startsWith('/applications') ? 'ct_recruitment_view' : 'ct_requirement_manage';
      assert.match(rest, new RegExp(`requireAdminOr\\('${want}'\\)`), p);
    }
  });
  it('no export: no export, csv, xlsx, exceljs or pdf code in any CT file', () => {
    for (const f of ctFiles) {
      const code = strip(read(f)).replace(/module\.exports/g, '');
      assert.ok(!/export|csv|xlsx|exceljs|pdfkit|res\.attachment|Content-Disposition/i.test(code), f);
    }
  });
  it('the raw resume path is never put in a response: resumeUrl is only read to be signed', () => {
    for (const f of ['controllers/ctRecruitmentController.js', 'controllers/ctMatchController.js', 'controllers/ctShortlistController.js']) {
      const code = strip(read(f));
      for (const m of code.matchAll(/resumeUrl/g)) {
        const around = code.slice(Math.max(0, m.index - 80), m.index + 80);
        assert.ok(/signedResume|\.select\(|'applicant\.profile|profile\.resumeUrl'|FIELDS|populate|resumeUrl: 1/.test(around), `${f}: ${around}`);
      }
    }
  });
  it('every controller writes to the access log, and a failed log blocks the response', () => {
    for (const f of ['controllers/ctRecruitmentController.js', 'controllers/ctRequirementController.js', 'controllers/ctMatchController.js', 'controllers/ctShortlistController.js']) {
      assert.match(read(f), /logCtAccess/, f);
      assert.match(read(f), /503/, f);
    }
  });
  it('deleted users are skipped wherever candidate data is read', () => {
    for (const f of ['controllers/ctRecruitmentController.js', 'controllers/ctMatchController.js', 'controllers/ctShortlistController.js']) {
      assert.match(read(f), /isDeleted/, f);
    }
  });
  it('only job seekers can be searched, shortlisted or opened by candidate id', () => {
    assert.match(read('controllers/ctMatchController.js'), /role: jobseekerRoleId/);
    assert.match(read('controllers/ctShortlistController.js'), /name: 'jobseeker'/);
  });
  it('the permission files agree and the Telecaller preset has only the two CT permissions', () => {
    const cfg = require('../config/staffPermissions');
    assert.deepEqual(cfg.STAFF_ROLES.telecaller.permissions, ['ct_recruitment_view', 'ct_requirement_manage']);
    const client = fs.readFileSync(path.join(SRV, '..', 'client', 'src', 'config', 'staffPermissions.js'), 'utf8');
    assert.deepEqual([...client.matchAll(/key: '([a-z_]+)'/g)].map((m) => m[1]), cfg.STAFF_PERMISSION_KEYS);
  });
  it('the hand-over doc lists the PROTECT_DOCUMENT_UPLOADS check and says what was not run', () => {
    const doc = fs.readFileSync(path.join(SRV, '..', 'docs', 'ct-panels-handover.md'), 'utf8');
    assert.match(doc, /PROTECT_DOCUMENT_UPLOADS=true/);
    assert.match(doc, /NOT run/);
    assert.ok(!/PROTECT_DOCUMENT_UPLOADS=true\s*\S*[A-Za-z0-9]{20,}/.test(doc));
  });
});
