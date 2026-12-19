'use strict';
// CT panels (task 6): resume match search. Stubs, no database.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('node:path');
const fs = require('node:fs');

process.env.JWT_SECRET = 'x'.repeat(40);
const SRV = path.join(__dirname, '..');

const logs = [];
let logFails = false;
let users = [];
let lastFilter = null;
let lastLimit = null;
let requirementDoc = null;
const realLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (/models\/User$/.test(request)) return { find: (f) => { lastFilter = f; return { select: () => ({ limit: (n) => { lastLimit = n; return { lean: async () => users }; } }) }; } };
  if (/models\/Role$/.test(request)) return { findOne: () => ({ select: () => ({ lean: async () => ({ _id: 'JOBSEEKER_ROLE' }) }) }) };
  if (/models\/CtRequirement$/.test(request)) return { findById: () => ({ lean: async () => requirementDoc }) };
  if (/models\/TeamActivityLog$/.test(request)) return { create: async (d) => { if (logFails) throw new Error('db down'); logs.push(d); return d; } };
  return realLoad.call(this, request, parent, ...rest);
};
const ctrl = require('../controllers/ctMatchController');
const { verifyUploadSignature } = require('../utils/signedUploads');

const makeRes = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.set = () => r; return r; };
const REQ = (query = {}) => ({ user: { id: '64b000000000000000000001', role: 'subadmin', name: 'Durga' }, query });
const U = (id, name, p = {}) => ({ _id: id, name, email: `${name}@x.in`, password: 'secret', profile: { phone: '9', location: '', skills: [], experienceLevel: '', resumeUrl: '', ...p } });
beforeEach(() => { logs.length = 0; logFails = false; users = []; lastFilter = null; lastLimit = null; requirementDoc = null; });

describe('criteria', () => {
  it('needs at least one of skills, experience, location', () => {
    assert.ok(ctrl.readCriteria({}).error);
    assert.ok(ctrl.readCriteria({ skills: ' , ' }).error);
    assert.ok(ctrl.readCriteria({ experience: 'wizard' }).error);
    assert.ok(ctrl.readCriteria({ skills: { $ne: 1 } }).error);
    assert.ok(ctrl.readCriteria({ skills: Array.from({ length: 31 }, (_, i) => `s${i}`) }).error);
  });
  it('skills come from a comma list or an array, trimmed and without repeats', () => {
    assert.deepEqual(ctrl.readCriteria({ skills: 'Hindi, hindi , Sales' }).criteria.skills, ['Hindi', 'Sales']);
    assert.deepEqual(ctrl.readCriteria({ skills: ['A', 'a'], location: 'Pondy' }).criteria.skills, ['A']);
  });
});

describe('scoring and order', () => {
  const c = { skills: ['Hindi', 'Sales', 'Excel'], experience: 'fresher', location: 'pondy' };
  const full = U('1', 'Full', { skills: ['hindi', ' SALES ', 'excel'], experienceLevel: 'fresher', location: 'Puducherry, Pondy' });
  const part = U('2', 'Part', { skills: ['Hindi'], experienceLevel: 'fresher', location: 'Chennai' });
  const locOnly = U('3', 'Loc', { skills: [], location: 'pondy west' });
  const none = U('4', 'None', { skills: ['Java'], experienceLevel: 'over_5_years', location: 'Delhi' });
  it('skills overlap is case-insensitive and ignores spaces and repeats', () => {
    assert.equal(ctrl.scoreUser(full, c), 100);
    assert.equal(ctrl.scoreUser(U('x', 'Rep', { skills: ['Hindi', 'hindi', 'HINDI'] }), { skills: ['Hindi', 'Sales'], experience: '', location: '' }), 35);
  });
  it('more overlap scores higher; experience and location add to it', () => {
    assert.ok(ctrl.scoreUser(full, c) > ctrl.scoreUser(part, c));
    assert.ok(ctrl.scoreUser(part, c) > ctrl.scoreUser(locOnly, c));
    assert.equal(ctrl.scoreUser(none, c), 0);
  });
  it('rank drops zero scores and orders best first; ties keep a fixed order', () => {
    const r = ctrl.rank([none, locOnly, part, full], c).map((x) => x.u.name);
    assert.deepEqual(r, ['Full', 'Part', 'Loc']);
    const tie = ctrl.rank([U('9', 'Zed', { location: 'pondy' }), U('8', 'Amy', { location: 'pondy' })], { skills: [], experience: '', location: 'pondy' }).map((x) => x.u.name);
    assert.deepEqual(tie, ['Amy', 'Zed']);
  });
  it('missing profile parts do not crash', () => {
    assert.equal(ctrl.scoreUser({ _id: 'z' }, c), 0);
    assert.equal(ctrl.scoreUser(U('s', 's', { skills: [null, 5, 'Hindi'] }), { skills: ['Hindi'], experience: '', location: '' }), 70);
  });
});

describe('who can be found', () => {
  it('only job seekers, never deleted or blocked, with regex symbols escaped', () => {
    const f = ctrl.candidateFilter({ skills: ['C++', 'a.b'], experience: 'fresher', location: 'x(y' }, 'ROLE');
    assert.equal(f.role, 'ROLE');
    assert.deepEqual(f.isDeleted, { $ne: true });
    assert.deepEqual(f.isAdminBlocked, { $ne: true });
    const skillRx = f.$or[0]['profile.skills'].$in;
    assert.ok(skillRx[0].test('c++') && !skillRx[0].test('cpp'));
    assert.ok(skillRx[1].test('A.B') && !skillRx[1].test('axb'));
    assert.equal(f.$or[2]['profile.location'].$regex, 'x\\(y');
  });
});

describe('handler', () => {
  it('returns paged matches with only the agreed fields, a signed resume link, and logs the search', async () => {
    users = [U('1', 'Full', { skills: ['Hindi'], location: 'Pondy', resumeUrl: '/uploads/resumes/a.pdf' }), U('2', 'NoCv', { skills: ['Hindi'] })];
    const res = makeRes();
    await ctrl.match(REQ({ skills: 'Hindi' }), res);
    assert.equal(res.statusCode, 200);
    for (const m of res.body.matches) assert.deepEqual(Object.keys(m).sort(), ['_id', 'location', 'name', 'phone', 'resumeLink', 'score', 'skills']);
    const withCv = res.body.matches.find((m) => m.name === 'Full');
    const u = new URL(withCv.resumeLink, 'http://x');
    assert.ok(verifyUploadSignature(u.pathname, u.searchParams.get('exp'), u.searchParams.get('sig')));
    assert.equal(res.body.matches.find((m) => m.name === 'NoCv').resumeLink, null);
    assert.ok(!JSON.stringify(res.body).includes('secret') && !JSON.stringify(res.body).includes('@x.in'), 'no email or password data');
    assert.equal(logs[0].action, 'ct_match_search');
    assert.match(logs[0].description, /criteria: skills/);
    assert.ok(!logs[0].description.includes('Hindi'), 'no typed value in the log');
  });
  it('page size is capped and one search reads a bounded number of profiles', async () => {
    users = Array.from({ length: 80 }, (_, i) => U(String(i), `P${String(i).padStart(2, '0')}`, { skills: ['Hindi'] }));
    const res = makeRes();
    await ctrl.match(REQ({ skills: 'Hindi', limit: '5000' }), res);
    assert.equal(res.body.limit, 50); assert.equal(res.body.matches.length, 50); assert.equal(res.body.total, 80);
    assert.equal(lastLimit, ctrl.CANDIDATE_CAP);
    const p2 = makeRes();
    await ctrl.match(REQ({ skills: 'Hindi', limit: '50', page: '2' }), p2);
    assert.equal(p2.body.matches.length, 30);
  });
  it('uses a requirement when requirementId is given; 404 and 400 cases', async () => {
    requirementDoc = { skills: ['Hindi'], experience: '', location: '' };
    users = [U('1', 'A', { skills: ['Hindi'] })];
    let res = makeRes(); await ctrl.match(REQ({ requirementId: '64b0000000000000000000aa' }), res);
    assert.equal(res.body.total, 1); assert.match(logs[0].description, /for a requirement/);
    requirementDoc = null;
    res = makeRes(); await ctrl.match(REQ({ requirementId: '64b0000000000000000000aa' }), res); assert.equal(res.statusCode, 404);
    res = makeRes(); await ctrl.match(REQ({ requirementId: 'nope' }), res); assert.equal(res.statusCode, 400);
  });
  it('a bad search is a 400 and logs nothing; a log failure returns 503 and no profiles', async () => {
    let res = makeRes(); await ctrl.match(REQ({}), res); assert.equal(res.statusCode, 400); assert.equal(logs.length, 0);
    logFails = true; users = [U('1', 'A', { skills: ['Hindi'] })];
    res = makeRes(); await ctrl.match(REQ({ skills: 'Hindi' }), res); assert.equal(res.statusCode, 503); assert.equal(res.body.matches, undefined);
  });
});

describe('source and route', () => {
  const src = fs.readFileSync(path.join(SRV, 'controllers', 'ctMatchController.js'), 'utf8');
  it('is not AI: no outside service, no AI package', () => {
    assert.ok(!/axios|generative-ai|gemini|openai|fetch\(|require\('https?'\)/i.test(src));
  });
  it('the route is GET only behind ct_requirement_manage; no export', () => {
    const routes = fs.readFileSync(path.join(SRV, 'routes', 'ctRoutes.js'), 'utf8');
    assert.match(routes, /router\.get\('\/match', requireAdminOr\('ct_requirement_manage'\)/);
    assert.ok(!/router\.(post|put|patch|delete)\('\/match/.test(routes));
  });
});
