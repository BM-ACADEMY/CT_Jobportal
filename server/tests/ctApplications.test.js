'use strict';
// CT panels (task 2): the applications list. Built with stubs so it runs without a database.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('node:path');
const fs = require('node:fs');

process.env.JWT_SECRET = 'x'.repeat(40);
const SRV = path.join(__dirname, '..');

const logs = [];
let logFails = false;
let aggregateResult = [];
let lastPipeline = null;
const ApplicationStub = {
  aggregate: async (p) => { lastPipeline = p; return aggregateResult; },
  findById: () => ({ select: () => ({ populate: () => ({ lean: async () => appDoc }) }) }),
};
let appDoc = null;
const realLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (/models\/Application$/.test(request)) return ApplicationStub;
  if (/models\/User$/.test(request)) return { collection: { name: 'users' } };
  if (/models\/Job$/.test(request)) return { collection: { name: 'jobs' } };
  if (/models\/TeamActivityLog$/.test(request)) {
    return { create: async (d) => { if (logFails) throw new Error('db down'); logs.push(d); return d; } };
  }
  return realLoad.call(this, request, parent, ...rest);
};

const ctrl = require('../controllers/ctRecruitmentController');
const { verifyUploadSignature } = require('../utils/signedUploads');

const makeRes = () => { const r = { statusCode: 200, body: null, headers: {} }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.set = (k, v) => { r.headers[k] = v; return r; }; return r; };
const REQ = (query = {}, params = {}) => ({ user: { id: '64b000000000000000000001', role: 'subadmin', name: 'Durga' }, query, params });
beforeEach(() => { logs.length = 0; logFails = false; aggregateResult = []; lastPipeline = null; appDoc = null; });

describe('query building', () => {
  it('rejects an unknown status, bad dates, and from after to', () => {
    assert.ok(ctrl.buildQuery({ status: 'hacked' }).error);
    assert.ok(ctrl.buildQuery({ from: '18-11-2026' }).error);
    assert.ok(ctrl.buildQuery({ from: '2026-12-10', to: '2026-12-01' }).error);
  });
  it('date range includes both end dates (India days)', () => {
    const { pipeline } = ctrl.buildQuery({ from: '2026-12-01', to: '2026-12-02' });
    const m = pipeline[0].$match.createdAt;
    assert.equal(m.$gte.toISOString(), '2026-11-30T18:30:00.000Z');
    assert.equal(m.$lt.toISOString(), '2026-12-02T18:30:00.000Z');
  });
  it('skips deleted users and has no company filter', () => {
    const { pipeline } = ctrl.buildQuery({});
    const after = pipeline.find((s) => s.$match && s.$match['applicant.isDeleted']).$match;
    assert.deepEqual(after['applicant.isDeleted'], { $ne: true });
    assert.ok(!JSON.stringify(pipeline).includes('company'));
  });
  it('job title, location and search are case-insensitive contains, with regex symbols escaped', () => {
    const { pipeline } = ctrl.buildQuery({ jobTitle: 'tele(', location: 'Pondy.', search: '99.*' });
    const after = pipeline.find((s) => s.$match && s.$match['applicant.isDeleted']).$match;
    assert.equal(after['job.title'].$regex, 'tele\\(');
    assert.equal(after['applicant.profile.location'].$regex, 'Pondy\\.');
    assert.equal(after.$or[0]['applicant.name'].$regex, '99\\.\\*');
    assert.equal(after.$or[1]['applicant.profile.phone'].$options, 'i');
  });
  it('query operators in a filter stay plain text (no widening)', () => {
    const { pipeline } = ctrl.buildQuery({ search: { $ne: '' }, status: { $ne: 'x' }, jobTitle: { $gt: '' } });
    assert.ok(pipeline);
    const after = pipeline.find((s) => s.$match && s.$match['applicant.isDeleted']).$match;
    assert.equal(after.$or, undefined);
    assert.equal(after['job.title'], undefined);
  });
  it('limit is capped at 100, default 25; page starts at 1; sort falls back to newest first', () => {
    assert.equal(ctrl.buildQuery({ limit: '5000' }).limit, 100);
    assert.equal(ctrl.buildQuery({}).limit, 25);
    assert.equal(ctrl.buildQuery({ page: '-3' }).page, 1);
    const { pipeline } = ctrl.buildQuery({ sort: 'password' });
    assert.deepEqual(pipeline.find((s) => s.$sort).$sort, { createdAt: -1, _id: -1 });
  });
});

describe('rows', () => {
  const doc = { _id: 'a1', createdAt: new Date('2026-12-01'), status: 'pending', applicant: { name: 'Ravi', email: 'r@x.in', profile: { phone: '9876543210', resumeUrl: '/uploads/resumes/r1.pdf' } }, job: { title: 'Telecaller' } };
  it('has exactly the agreed fields and nothing else about the person', () => {
    const row = ctrl.shapeRow(doc);
    assert.deepEqual(Object.keys(row).sort(), ['_id', 'appliedAt', 'email', 'jobTitle', 'name', 'phone', 'resumeLink', 'status']);
  });
  it('resume is a signed link, never the raw path', () => {
    const row = ctrl.shapeRow(doc);
    const u = new URL(row.resumeLink, 'http://x');
    assert.equal(u.pathname, '/uploads/resumes/r1.pdf');
    assert.ok(verifyUploadSignature(u.pathname, u.searchParams.get('exp'), u.searchParams.get('sig')));
    assert.notEqual(row.resumeLink, '/uploads/resumes/r1.pdf');
  });
  it('a missing resume or an outside address gives null, not a raw value', () => {
    assert.equal(ctrl.shapeRow({ ...doc, applicant: { ...doc.applicant, profile: { resumeUrl: '' } } }).resumeLink, null);
    assert.equal(ctrl.shapeRow({ ...doc, applicant: { ...doc.applicant, profile: { resumeUrl: 'https://evil.example/cv.pdf' } } }).resumeLink, null);
  });
});

describe('handlers', () => {
  it('list returns rows and writes a TeamActivityLog entry with filter names only', async () => {
    aggregateResult = [{ total: [{ n: 1 }], rows: [{ _id: 'a1', createdAt: new Date(), status: 'pending', applicant: { name: 'Ravi', profile: {} }, job: { title: 'T' } }] }];
    const res = makeRes();
    await ctrl.listApplications(REQ({ search: '9876543210', status: 'pending' }), res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.headers['Cache-Control'], 'no-store');
    assert.equal(logs.length, 1);
    assert.equal(logs[0].action, 'ct_applications_view');
    assert.match(logs[0].description, /filters: search, status/);
    assert.ok(!logs[0].description.includes('9876543210'), 'no typed value in the log');
  });
  it('a bad query is a 400 and logs nothing', async () => {
    const res = makeRes();
    await ctrl.listApplications(REQ({ status: 'nope' }), res);
    assert.equal(res.statusCode, 400);
    assert.equal(logs.length, 0);
  });
  it('if the view cannot be logged, no data is returned', async () => {
    logFails = true;
    aggregateResult = [{ total: [{ n: 1 }], rows: [{ _id: 'a1', applicant: { name: 'Ravi' } }] }];
    const res = makeRes();
    await ctrl.listApplications(REQ(), res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.applications, undefined);
  });
  it('resume link: signed, logged, 404 for a deleted user or no resume, 400 for a bad id', async () => {
    const id = '64b0000000000000000000aa';
    appDoc = { applicant: { isDeleted: false, profile: { resumeUrl: '/uploads/resumes/r1.pdf' } } };
    let res = makeRes(); await ctrl.resumeLink(REQ({}, { id }), res);
    assert.equal(res.statusCode, 200); assert.match(res.body.url, /sig=/); assert.equal(logs[0].action, 'ct_resume_view');
    appDoc = { applicant: { isDeleted: true, profile: { resumeUrl: '/uploads/resumes/r1.pdf' } } };
    res = makeRes(); await ctrl.resumeLink(REQ({}, { id }), res); assert.equal(res.statusCode, 404);
    appDoc = { applicant: { isDeleted: false, profile: { resumeUrl: '' } } };
    res = makeRes(); await ctrl.resumeLink(REQ({}, { id }), res); assert.equal(res.statusCode, 404);
    res = makeRes(); await ctrl.resumeLink(REQ({}, { id: 'abc' }), res); assert.equal(res.statusCode, 400);
    assert.equal(logs.length, 1, 'only the successful view is logged');
  });
});

describe('routes', () => {
  const src = fs.readFileSync(path.join(SRV, 'routes', 'ctRoutes.js'), 'utf8');
  it('every route has sign-in and ct_recruitment_view, and is a GET (read-only, no export route)', () => {
    assert.match(src, /router\.use\(verifyToken\)/);
    const routes = [...src.matchAll(/router\.(\w+)\('([^']+)'([^\n]*)/g)];
    assert.ok(routes.length >= 2);
    for (const [, verb, p, rest] of routes) {
      if (p.startsWith('/applications')) assert.equal(verb, 'get', p);
      assert.match(rest, /requireAdminOr\('ct_/, p);
      assert.ok(!/export|csv|xlsx|download|print/i.test(p), p);
    }
  });
  it('is mounted at /api/ct in index.js', () => {
    assert.match(fs.readFileSync(path.join(SRV, 'index.js'), 'utf8'), /app\.use\('\/api\/ct', require\('\.\/routes\/ctRoutes'\)\)/);
  });
  it('the access-log model allows ct_ actions without a company', () => {
    const m = fs.readFileSync(path.join(SRV, 'models', 'TeamActivityLog.js'), 'utf8');
    assert.match(m, /startsWith\('ct_'\)/);
    for (const a of require('../utils/ctAccessLog').CT_ACTIONS) assert.ok(m.includes(`'${a}'`), a);
  });
});
