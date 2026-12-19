'use strict';
// CT panels (task 4): requirement records API. Stubs, no database.
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('node:path');
const fs = require('node:fs');

process.env.JWT_SECRET = 'x'.repeat(40);
const SRV = path.join(__dirname, '..');

const logs = [];
let logFails = false;
const store = [];
const calls = [];
const ReqStub = {
  countDocuments: async () => store.length,
  find: (f) => { calls.push(['find', f]); return { sort: () => ({ skip: () => ({ limit: () => ({ lean: async () => store }) }) }) }; },
  findById: () => ({ lean: async () => store[0] || null }),
  create: async (d) => { const doc = { _id: 'r1', ...d, createdAt: new Date(), updatedAt: new Date() }; store.push(doc); return doc; },
  findByIdAndUpdate: (id, update) => ({ lean: async () => (store[0] ? Object.assign(store[0], update.$set) : null) }),
};
const realLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (/models\/CtRequirement$/.test(request)) return ReqStub;
  if (/models\/TeamActivityLog$/.test(request)) return { create: async (d) => { if (logFails) throw new Error('db down'); logs.push(d); return d; } };
  return realLoad.call(this, request, parent, ...rest);
};
const ctrl = require('../controllers/ctRequirementController');

const makeRes = () => { const r = { statusCode: 200, body: null }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.set = () => r; return r; };
const ID = '64b0000000000000000000aa';
const REQ = (o = {}) => ({ user: { id: '64b000000000000000000001', role: 'subadmin', name: 'Durga' }, query: {}, params: {}, body: {}, ...o });
const GOOD = { title: 'Telecallers', openings: 10, skills: ['Hindi', 'hindi', ' Sales '], experience: 'fresher', location: 'Puducherry', notes: 'Walk-in' };
beforeEach(() => { logs.length = 0; logFails = false; store.length = 0; calls.length = 0; });

describe('validation', () => {
  it('create needs a title and whole openings from 1', () => {
    assert.ok(ctrl.validateBody({ openings: 3 }).error);
    assert.ok(ctrl.validateBody({ title: '   ', openings: 3 }).error);
    for (const n of [0, -1, 1.5, '2.5', 'abc', null, 10001]) assert.ok(ctrl.validateBody({ title: 'T', openings: n }).error, String(n));
    assert.equal(ctrl.validateBody({ title: 'T', openings: '4' }).value.openings, 4);
  });
  it('status outside the three values is refused', () => {
    assert.ok(ctrl.validateBody({ title: 'T', openings: 1, status: 'Done' }).error);
    assert.equal(ctrl.validateBody({ title: 'T', openings: 1, status: 'In Progress' }).value.status, 'In Progress');
  });
  it('skills are trimmed and de-duplicated without caring about case; limits apply', () => {
    assert.deepEqual(ctrl.validateBody(GOOD).value.skills, ['Hindi', 'Sales']);
    assert.ok(ctrl.validateBody({ ...GOOD, skills: 'Hindi' }).error);
    assert.ok(ctrl.validateBody({ ...GOOD, skills: Array(31).fill('a') }).error);
    assert.ok(ctrl.validateBody({ ...GOOD, skills: ['x'.repeat(51)] }).error);
    assert.ok(ctrl.validateBody({ ...GOOD, skills: [{ $ne: 1 }] }).error);
  });
  it('long text and a bad experience value are refused', () => {
    assert.ok(ctrl.validateBody({ ...GOOD, title: 'x'.repeat(121) }).error);
    assert.ok(ctrl.validateBody({ ...GOOD, notes: 'x'.repeat(2001) }).error);
    assert.ok(ctrl.validateBody({ ...GOOD, location: 'x'.repeat(101) }).error);
    assert.ok(ctrl.validateBody({ ...GOOD, experience: 'expert' }).error);
  });
  it('createdBy, _id and unknown fields in the body are dropped', () => {
    const v = ctrl.validateBody({ ...GOOD, createdBy: 'someone-else', _id: 'x', isAdmin: true }).value;
    assert.equal(v.createdBy, undefined); assert.equal(v._id, undefined); assert.equal(v.isAdmin, undefined);
  });
  it('edit checks only what was sent, and refuses an empty edit and any status change', () => {
    assert.equal(ctrl.validateBody({ openings: 5 }, { partial: true }).value.openings, 5);
    assert.ok(ctrl.validateBody({}, { partial: true }).error);
    assert.ok(ctrl.validateBody({ openings: 0 }, { partial: true }).error);
    assert.ok(ctrl.validateBody({ status: 'Closed' }, { partial: true }).error, 'status only through its own route');
  });
});

describe('handlers', () => {
  it('create sets createdBy from the login, never from the body, and logs the change', async () => {
    const res = makeRes();
    await ctrl.create(REQ({ body: { ...GOOD, createdBy: 'attacker' } }), res);
    assert.equal(res.statusCode, 201);
    assert.equal(store[0].createdBy, '64b000000000000000000001');
    assert.equal(logs[0].action, 'ct_requirement_change');
  });
  it('a bad create is a 400 and nothing is saved or logged', async () => {
    const res = makeRes();
    await ctrl.create(REQ({ body: { title: 'T', openings: 0 } }), res);
    assert.equal(res.statusCode, 400); assert.equal(store.length, 0); assert.equal(logs.length, 0);
  });
  it('list filters by status, refuses an unknown status, caps the limit, and logs', async () => {
    let res = makeRes();
    await ctrl.list(REQ({ query: { status: 'Open', limit: '9999' } }), res);
    assert.equal(res.statusCode, 200); assert.equal(res.body.limit, 100);
    assert.deepEqual(calls[0][1], { status: 'Open' });
    assert.equal(logs[0].action, 'ct_requirement_view');
    res = makeRes();
    await ctrl.list(REQ({ query: { status: 'Weird' } }), res);
    assert.equal(res.statusCode, 400);
  });
  it('edit and status change work, are logged, 404 for a missing one, 400 for a bad id or status', async () => {
    store.push({ _id: ID, title: 'T', openings: 2, status: 'Open', createdBy: 'u' });
    let res = makeRes();
    await ctrl.update(REQ({ params: { id: ID }, body: { openings: 7 } }), res);
    assert.equal(res.body.requirement.openings, 7);
    res = makeRes();
    await ctrl.setStatus(REQ({ params: { id: ID }, body: { status: 'Closed' } }), res);
    assert.equal(res.body.requirement.status, 'Closed');
    assert.equal(logs.length, 2);
    res = makeRes(); await ctrl.setStatus(REQ({ params: { id: ID }, body: { status: 'Nope' } }), res); assert.equal(res.statusCode, 400);
    res = makeRes(); await ctrl.update(REQ({ params: { id: 'bad' }, body: { openings: 1 } }), res); assert.equal(res.statusCode, 400);
    store.length = 0;
    res = makeRes(); await ctrl.update(REQ({ params: { id: ID }, body: { openings: 1 } }), res); assert.equal(res.statusCode, 404);
  });
  it('if the action cannot be logged the caller gets a 503, not a silent success', async () => {
    logFails = true;
    const res = makeRes();
    await ctrl.list(REQ(), res);
    assert.equal(res.statusCode, 503);
  });
});

describe('routes', () => {
  const src = fs.readFileSync(path.join(SRV, 'routes', 'ctRoutes.js'), 'utf8');
  const routes = [...src.matchAll(/router\.(\w+)\('([^']+)'([^\n]*)/g)].filter((m) => m[2].startsWith('/requirements'));
  it('every requirement route needs ct_requirement_manage', () => {
    assert.ok(routes.length >= 5);
    for (const [, , p, rest] of routes) assert.match(rest, /requireAdminOr\('ct_requirement_manage'\)/, p);
  });
  it('a requirement cannot be deleted (the only DELETE is a shortlist entry) and there is no export route', () => {
    const deletes = [...src.matchAll(/router\.delete\('([^']+)'/g)].map((m) => m[1]);
    assert.deepEqual(deletes, ['/requirements/:id/shortlist/:candidateId']);
    assert.ok(!/export|csv|xlsx/i.test(src.replace(/\/\/.*$/gm, '').replace('module.exports', '')));
  });
  it('the model allows exactly the three statuses and requires createdBy', () => {
    const m = fs.readFileSync(path.join(SRV, 'models', 'CtRequirement.js'), 'utf8');
    assert.match(m, /enum: \['Open', 'In Progress', 'Closed'\]/);
    assert.match(m, /createdBy: \{[^}]*required: true/);
  });
});
