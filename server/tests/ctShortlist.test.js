'use strict';
// CT panels (task 7): shortlist. Stubs, no database.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('node:path');
const fs = require('node:fs');

process.env.JWT_SECRET = 'x'.repeat(40);
const SRV = path.join(__dirname, '..');

const logs = [];
let logFails = false;
let requirement = { _id: 'r', status: 'Open' };
let userDoc = null;
let rows = [];
const created = [];
let deleteCount = 1;
const realLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (/models\/CtRequirement$/.test(request)) return { findById: () => ({ select: () => ({ lean: async () => requirement }) }) };
  if (/models\/CtShortlist$/.test(request)) {
    return {
      find: () => ({ sort: () => ({ limit: () => ({ populate: () => ({ lean: async () => rows }) }) }) }),
      create: async (d) => { if (created.some((c) => c.requirement === d.requirement && c.candidate === d.candidate)) { const e = new Error('dup'); e.code = 11000; throw e; } created.push(d); return d; },
      deleteOne: async () => ({ deletedCount: deleteCount }),
    };
  }
  if (/models\/User$/.test(request)) return { findById: () => ({ select: () => ({ lean: async () => userDoc }) }) };
  if (/models\/Role$/.test(request)) return { findOne: () => ({ select: () => ({ lean: async () => ({ _id: 'JS' }) }) }) };
  if (/models\/TeamActivityLog$/.test(request)) return { create: async (d) => { if (logFails) throw new Error('db down'); logs.push(d); return d; } };
  return realLoad.call(this, request, parent, ...rest);
};
const ctrl = require('../controllers/ctShortlistController');
const { verifyUploadSignature } = require('../utils/signedUploads');

const makeRes = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.set = () => r; return r; };
const RID = '64b0000000000000000000aa';
const CID = '64b0000000000000000000bb';
const REQ = (o = {}) => ({ user: { id: '64b000000000000000000001', role: 'subadmin', name: 'Durga' }, params: { id: RID }, body: {}, ...o });
const GOODUSER = { role: 'JS', isDeleted: false, isAdminBlocked: false, profile: { resumeUrl: '/uploads/resumes/a.pdf' } };
beforeEach(() => { logs.length = 0; logFails = false; requirement = { _id: 'r', status: 'Open' }; userDoc = { ...GOODUSER }; rows = []; created.length = 0; deleteCount = 1; });

describe('add', () => {
  it('adds, takes addedBy from the login, and logs', async () => {
    const res = makeRes();
    await ctrl.add(REQ({ body: { candidateId: CID, note: 'call Mon', addedBy: 'attacker' } }), res);
    assert.equal(res.statusCode, 201);
    assert.equal(created[0].addedBy, '64b000000000000000000001');
    assert.equal(logs[0].action, 'ct_shortlist_change');
  });
  it('adding the same person twice makes one row and is not an error', async () => {
    await ctrl.add(REQ({ body: { candidateId: CID } }), makeRes());
    const res = makeRes();
    await ctrl.add(REQ({ body: { candidateId: CID } }), res);
    assert.equal(res.statusCode, 200); assert.equal(res.body.alreadyShortlisted, true);
    assert.equal(created.length, 1);
  });
  it('refuses a missing, deleted, blocked or non-job-seeker candidate, and a missing or closed requirement', async () => {
    for (const u of [null, { ...GOODUSER, isDeleted: true }, { ...GOODUSER, isAdminBlocked: true }, { ...GOODUSER, role: 'RECRUITER' }]) {
      userDoc = u; const res = makeRes();
      await ctrl.add(REQ({ body: { candidateId: CID } }), res);
      assert.equal(res.statusCode, 404);
    }
    userDoc = { ...GOODUSER }; requirement = null;
    let res = makeRes(); await ctrl.add(REQ({ body: { candidateId: CID } }), res); assert.equal(res.statusCode, 404);
    requirement = { status: 'Closed' };
    res = makeRes(); await ctrl.add(REQ({ body: { candidateId: CID } }), res); assert.equal(res.statusCode, 400);
    assert.equal(created.length, 0);
  });
  it('bad ids, object ids in the body and a long note are 400', async () => {
    for (const body of [{}, { candidateId: 'x' }, { candidateId: { $ne: 1 } }, { candidateId: CID, note: 'x'.repeat(501) }]) {
      const res = makeRes(); await ctrl.add(REQ({ body }), res); assert.equal(res.statusCode, 400);
    }
    const res = makeRes(); await ctrl.add(REQ({ params: { id: 'bad' }, body: { candidateId: CID } }), res); assert.equal(res.statusCode, 400);
  });
});

describe('list', () => {
  it('shows live candidates only, with a signed resume link and no email', async () => {
    rows = [
      { createdAt: new Date(), note: 'n', candidate: { _id: 'c1', name: 'Live', email: 'a@x.in', profile: { phone: '9', skills: ['Hindi'], resumeUrl: '/uploads/resumes/a.pdf' } } },
      { createdAt: new Date(), candidate: { _id: 'c2', name: 'Gone', isDeleted: true, profile: {} } },
      { createdAt: new Date(), candidate: null },
    ];
    const res = makeRes();
    await ctrl.list(REQ(), res);
    assert.equal(res.body.total, 1);
    const row = res.body.shortlisted[0];
    assert.deepEqual(Object.keys(row).sort(), ['_id', 'addedAt', 'location', 'name', 'note', 'phone', 'resumeLink', 'skills']);
    const u = new URL(row.resumeLink, 'http://x');
    assert.ok(verifyUploadSignature(u.pathname, u.searchParams.get('exp'), u.searchParams.get('sig')));
    assert.equal(logs[0].action, 'ct_shortlist_view');
  });
  it('404 for a missing requirement; 503 and no data if the view cannot be logged', async () => {
    requirement = null; let res = makeRes(); await ctrl.list(REQ(), res); assert.equal(res.statusCode, 404);
    requirement = { _id: 'r' }; logFails = true; rows = [{ candidate: { _id: 'c', name: 'A', profile: {} } }];
    res = makeRes(); await ctrl.list(REQ(), res); assert.equal(res.statusCode, 503); assert.equal(res.body.shortlisted, undefined);
  });
});

describe('remove and resume', () => {
  it('removes and logs; 404 when not on the list; 400 for bad ids', async () => {
    let res = makeRes(); await ctrl.remove(REQ({ params: { id: RID, candidateId: CID } }), res);
    assert.equal(res.statusCode, 200); assert.equal(logs[0].action, 'ct_shortlist_change');
    deleteCount = 0; res = makeRes(); await ctrl.remove(REQ({ params: { id: RID, candidateId: CID } }), res); assert.equal(res.statusCode, 404);
    res = makeRes(); await ctrl.remove(REQ({ params: { id: RID, candidateId: 'x' } }), res); assert.equal(res.statusCode, 400);
  });
  it('a candidate resume link is signed and logged; refused for deleted, blocked, non-job-seeker or no resume', async () => {
    let res = makeRes(); await ctrl.resumeLink(REQ({ params: { userId: CID } }), res);
    assert.equal(res.statusCode, 200); assert.match(res.body.url, /sig=/); assert.equal(logs[0].action, 'ct_resume_view');
    for (const u of [{ ...GOODUSER, isDeleted: true }, { ...GOODUSER, role: 'X' }, { ...GOODUSER, profile: { resumeUrl: '' } }, null]) {
      userDoc = u; res = makeRes(); await ctrl.resumeLink(REQ({ params: { userId: CID } }), res); assert.equal(res.statusCode, 404);
    }
    assert.equal(logs.length, 1);
  });
});

describe('model and routes', () => {
  it('the pair requirement plus candidate is a unique index', () => {
    const m = fs.readFileSync(path.join(SRV, 'models', 'CtShortlist.js'), 'utf8');
    assert.match(m, /index\(\{ requirement: 1, candidate: 1 \}, \{ unique: true \}\)/);
  });
  it('all shortlist and candidate routes need ct_requirement_manage', () => {
    const src = fs.readFileSync(path.join(SRV, 'routes', 'ctRoutes.js'), 'utf8');
    const rs = [...src.matchAll(/router\.(\w+)\('([^']+)'([^\n]*)/g)].filter((m) => /shortlist|candidates/.test(m[2]));
    assert.equal(rs.length, 4);
    for (const [, , p, rest] of rs) assert.match(rest, /requireAdminOr\('ct_requirement_manage'\)/, p);
  });
});
