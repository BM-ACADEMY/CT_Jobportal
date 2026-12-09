// V2-22: a Limited admin (second admin login) works only on pages an Owner approved, at the approved level.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { checkLimited, levelOf, pathOf } = require('../middlewares/adminLevel');

// Runs the real check with a preloaded admin account (no database).
const run = async ({ method = 'GET', baseUrl = '/api/admin', p = '/', query = {}, level = 'limited', access = {} }) => {
  const req = { method, baseUrl, path: p, query, user: { id: 'a'.repeat(24), role: 'admin' }, adminAccount: { level, pageAccess: access } };
  let status = 200; let body = null;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; } };
  const ok = await checkLimited(req, res);
  return { ok, status, body };
};

test('every page is locked for a new Limited admin', async () => {
  for (const [method, baseUrl, p] of [['GET', '/api/admin', '/users'], ['GET', '/api/admin', '/dashboard-stats'], ['GET', '/api/payments', '/admin/refunds'], ['GET', '/api/tickets', '/admin/all']]) {
    const r = await run({ method, baseUrl, p });
    assert.equal(r.ok, false, `${method} ${baseUrl}${p}`);
    assert.equal(r.status, 403);
    assert.equal(r.body.limited, true);
    assert.match(r.body.msg, /Get access from admin/);
  }
});

test('View only: can read, cannot change or delete', async () => {
  const access = { users: 'view' };
  assert.equal((await run({ p: '/users', access })).ok, true);
  const put = await run({ method: 'PUT', p: '/users/1', access });
  assert.equal(put.ok, false);
  assert.match(put.body.msg, /View only\. Ask the admin for Edit/);
  assert.equal((await run({ method: 'DELETE', p: '/users/1', access })).ok, false);
});

test('Edit: can add and change, cannot delete or export', async () => {
  const access = { users: 'edit', brand_leads: 'edit' };
  assert.equal((await run({ method: 'PUT', p: '/users/1', access })).ok, true);
  assert.equal((await run({ method: 'PATCH', p: '/users/1/block', access })).ok, true);
  const del = await run({ method: 'DELETE', p: '/users/1', access });
  assert.equal(del.ok, false);
  assert.match(del.body.msg, /Ask the admin for Full access/);
  assert.equal((await run({ p: '/brand-leads', query: { format: 'csv' }, access })).ok, false, 'CSV export needs Full');
});

test('Full: can delete (closes the 22 Nov problem only when approved)', async () => {
  assert.equal((await run({ method: 'DELETE', p: '/jobs/1', access: { jobs: 'full' } })).ok, true);
  assert.equal((await run({ method: 'DELETE', p: '/jobs/1', access: { jobs: 'edit' } })).ok, false);
  assert.equal((await run({ method: 'DELETE', p: '/jobs/1' })).ok, false);
});

test('money pages open only by approval (Kamar, 9 Dec)', async () => {
  assert.equal((await run({ method: 'POST', baseUrl: '/api/payments', p: '/admin/refunds/1/approve' })).ok, false);
  assert.equal((await run({ method: 'POST', baseUrl: '/api/payments', p: '/admin/refunds/1/approve', access: { refunds: 'edit' } })).ok, true);
  assert.equal((await run({ method: 'POST', baseUrl: '/api/coupons', p: '/', access: { coupons: 'view' } })).ok, false);
});

test('Admins, Staff and 2-step login stay Owner-only, even with Full (Kamar, 9 Dec)', async () => {
  const access = { admins: 'full', staff: 'full', settings: 'full' };
  for (const [method, p] of [['POST', '/admins'], ['DELETE', '/admins/1'], ['GET', '/admins'], ['POST', '/staff'], ['PATCH', '/2fa'],
    ['PUT', '/page-access/admins/1'], ['GET', '/page-access/requests'], ['POST', '/page-access/requests/1/decide']]) {
    const r = await run({ method, p, access });
    assert.equal(r.ok, false, `${method} ${p}`);
    assert.equal(r.body.msg, 'Only the Owner can do this.');
  }
});

test('own account, menu badges and asking for access always work', async () => {
  for (const [method, p] of [['GET', '/menu-counts'], ['PUT', '/profile'], ['PATCH', '/change-password'], ['GET', '/page-access/me'], ['POST', '/page-access/request']]) {
    assert.equal((await run({ method, p })).ok, true, `${method} ${p}`);
  }
});

test('outside admin pages: reads and the bell work; changes are refused', async () => {
  assert.equal((await run({ baseUrl: '/api/jobs', p: '/' })).ok, true);
  assert.equal((await run({ method: 'PATCH', baseUrl: '/api/notifications', p: '/1/read' })).ok, true);
  assert.equal((await run({ method: 'PUT', baseUrl: '/api/jobs', p: '/1' })).ok, false, 'a shared route that trusts role admin in its code');
});

test('Owners and other roles are not affected', async () => {
  assert.equal((await run({ method: 'DELETE', p: '/users/1', level: 'owner' })).ok, true);
  const req = { method: 'DELETE', baseUrl: '/api/jobs', path: '/1', user: { id: 'b'.repeat(24), role: 'recruiter' } };
  assert.equal(await checkLimited(req, {}), true);
});

test('the check runs in verifyToken, authorizeRoles, isAdmin and the staff gate', () => {
  const auth = fs.readFileSync(path.join(__dirname, '..', 'middlewares', 'authMiddleware.js'), 'utf8');
  assert.equal((auth.match(/checkLimited\(req, res\)/g) || []).length, 3, 'verifyToken, authorizeRoles, isAdmin');
  const staff = fs.readFileSync(path.join(__dirname, '..', 'middlewares', 'staffPermission.js'), 'utf8');
  assert.match(staff, /checkLimited\(req, res\)/, 'requireAdminOr no longer lets a Limited admin skip the check');
});

test('level defaults to owner so every existing admin keeps full access', () => {
  assert.equal(levelOf(null), 'owner');
  assert.equal(levelOf({}), 'owner');
  assert.equal(levelOf({ level: 'limited' }), 'limited');
});

test('pathOf strips /api and trailing slash', () => assert.equal(pathOf({ baseUrl: '/api/admin', path: '/users/1/' }), '/admin/users/1'));
