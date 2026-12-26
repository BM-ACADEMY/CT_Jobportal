'use strict';
// CT panels (task 1): the Telecaller preset and the two CT permissions.
// Who passes and who gets 403 through requireAdminOr, and that both permission files agree.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('node:path');
const fs = require('node:fs');

process.env.JWT_SECRET = 'x'.repeat(40);
const SRV = path.join(__dirname, '..');

let stubUser = null;
const UserStub = { findById: () => ({ select: () => ({ lean: async () => stubUser }) }) };
const realLoad = Module._load;
Module._load = function (request, parent, ...rest) {
  if (/models\/User$/.test(request)) return UserStub;
  return realLoad.call(this, request, parent, ...rest);
};

const { requireAdminOr } = require('../middlewares/staffPermission');
const cfg = require('../config/staffPermissions');

const makeRes = () => { const res = { statusCode: 200, body: null }; res.status = (c) => { res.statusCode = c; return res; }; res.json = (b) => { res.body = b; return res; }; return res; };
const run = async (mw, user, staff) => {
  stubUser = staff === undefined ? null : { staff };
  const res = makeRes();
  let passed = false;
  await mw({ user }, res, () => { passed = true; });
  return { passed, status: res.statusCode };
};
const ADMIN = { id: 'a', role: 'admin' };
const STAFF = { id: 's', role: 'subadmin' };

describe('Telecaller preset', () => {
  it('holds exactly the two CT permissions', () => {
    assert.deepEqual(cfg.STAFF_ROLES.telecaller.permissions, ['ct_recruitment_view', 'ct_requirement_manage']);
    assert.ok(cfg.STAFF_ROLE_KEYS.includes('telecaller'));
    assert.ok(cfg.STAFF_PERMISSION_KEYS.includes('ct_recruitment_view'));
    assert.ok(cfg.STAFF_PERMISSION_KEYS.includes('ct_requirement_manage'));
  });
  it('gives no access to payments, plans, users, tickets, requests, colleges or WhatsApp', () => {
    const others = cfg.STAFF_PERMISSION_KEYS.filter((k) => !k.startsWith('ct_'));
    for (const k of others) assert.ok(!cfg.STAFF_ROLES.telecaller.permissions.includes(k), k);
  });
  it('no other preset carries a CT permission', () => {
    for (const [name, role] of Object.entries(cfg.STAFF_ROLES)) {
      if (name === 'telecaller') continue;
      assert.ok(!role.permissions.some((k) => k.startsWith('ct_')), name);
    }
  });
  it('the client copy has the same preset and permissions', () => {
    const client = fs.readFileSync(path.join(SRV, '..', 'client', 'src', 'config', 'staffPermissions.js'), 'utf8');
    assert.match(client, /telecaller: \{ label: 'Telecaller', permissions: \['ct_recruitment_view', 'ct_requirement_manage'\] \}/);
    assert.deepEqual([...client.matchAll(/key: '([a-z_]+)'/g)].map((m) => m[1]), cfg.STAFF_PERMISSION_KEYS);
  });
});

describe('requireAdminOr with the CT permissions', () => {
  const recruit = () => requireAdminOr('ct_recruitment_view');
  const requirement = () => requireAdminOr('ct_requirement_manage');
  const telecaller = { role: 'telecaller', permissions: cfg.STAFF_ROLES.telecaller.permissions };

  it('admin passes both without holding either permission', async () => {
    assert.equal((await run(recruit(), ADMIN)).passed, true);
    assert.equal((await run(requirement(), ADMIN)).passed, true);
  });
  it('a Telecaller passes both', async () => {
    assert.equal((await run(recruit(), STAFF, telecaller)).passed, true);
    assert.equal((await run(requirement(), STAFF, telecaller)).passed, true);
  });
  it('staff with only ct_recruitment_view: recruitment passes, requirement is 403', async () => {
    const s = { role: 'telecaller', permissions: ['ct_recruitment_view'] };
    assert.equal((await run(recruit(), STAFF, s)).passed, true);
    assert.equal((await run(requirement(), STAFF, s)).status, 403);
  });
  it('staff with only ct_requirement_manage: requirement passes, recruitment is 403', async () => {
    const s = { role: 'telecaller', permissions: ['ct_requirement_manage'] };
    assert.equal((await run(requirement(), STAFF, s)).passed, true);
    assert.equal((await run(recruit(), STAFF, s)).status, 403);
  });
  it('other staff roles get 403 on both', async () => {
    for (const key of ['support', 'counsellor', 'college_verifier', 'sales']) {
      const s = { role: key, permissions: cfg.STAFF_ROLES[key].permissions };
      assert.equal((await run(recruit(), STAFF, s)).status, 403, key);
      assert.equal((await run(requirement(), STAFF, s)).status, 403, key);
    }
  });
  it('a subadmin with no staff record gets 403', async () => {
    assert.equal((await run(recruit(), STAFF, null)).status, 403);
  });
  it('job seekers, recruiters, companies, colleges and no login get 403', async () => {
    for (const u of [{ id: 'j', role: 'jobseeker' }, { id: 'r', role: 'recruiter' }, { id: 'c', role: 'company' }, { id: 'x', role: 'college' }, null]) {
      assert.equal((await run(recruit(), u, telecaller)).status, 403, String(u && u.role));
      assert.equal((await run(requirement(), u, telecaller)).status, 403, String(u && u.role));
    }
  });
});
