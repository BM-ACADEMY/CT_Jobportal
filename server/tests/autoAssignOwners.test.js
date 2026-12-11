// V2-02 auto-assign to team members: who may own what, request kinds, staff "My items".
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { REQUEST_TYPES, RULE_KEYS, isRuleKey, keyFor, permissionFor, canOwn, ownableKeys, loadOwners } = require('../utils/needsActionOwners');
const { buildNeedsAction } = require('../utils/needsAction');

const read = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');

test('request kinds match the AdminRequest model', () => {
  const m = read('models', 'AdminRequest.js').match(/enum:\s*\[([^\]]*counselling[^\]]*)\]/);
  const fromModel = m[1].match(/'([a-z_]+)'/g).map((s) => s.replace(/'/g, ''));
  assert.deepEqual([...fromModel].sort(), [...REQUEST_TYPES].sort());
});

test('rule keys: every type plus one per request kind', () => {
  assert.ok(isRuleKey('college') && isRuleKey('request') && isRuleKey('request:counselling'));
  assert.ok(!isRuleKey('request:nope') && !isRuleKey('payment'));
  assert.equal(RULE_KEYS.length, 12 + REQUEST_TYPES.length);
  assert.equal(keyFor('request', 'company_proof'), 'request:company_proof');
  assert.equal(keyFor('college', 'x'), 'college');
});

test('staff own only what their permissions open; admins own anything', () => {
  assert.equal(permissionFor('review'), null);
  assert.equal(permissionFor('request:company_proof'), null);
  assert.equal(permissionFor('request:counselling'), 'requests_view');
  const sales = { admin: false, permissions: ['whatsapp_inbox'] };
  assert.deepEqual(ownableKeys(sales), ['whatsapp']);
  const counsellor = { admin: false, permissions: ['requests_view'] };
  assert.deepEqual(ownableKeys(counsellor), ['request', 'request:counselling', 'request:mock_interview', 'request:ai_resume_review']);
  assert.ok(canOwn({ admin: true }, 'request:company_proof'));
  assert.ok(!canOwn(undefined, 'college'), 'unknown or removed staff own nothing');
});

test('loadOwners keeps admins and current staff only', async () => {
  const A = 'a'.repeat(24); const S = 'b'.repeat(24); const J = 'c'.repeat(24);
  const chain = (rows) => { const q = { select: () => q, populate: () => q, lean: async () => rows }; return q; };
  const map = await loadOwners([A, S, J, 'bad'], {
    Admin: { find: () => chain([{ _id: A, name: 'Kamar' }]) },
    User: { find: () => chain([
      { _id: S, name: 'Meena', role: { name: 'subadmin' }, staff: { permissions: ['requests_view'] } },
      { _id: J, name: 'Was staff', role: { name: 'jobseeker' }, staff: { permissions: [] } }
    ]) }
  });
  assert.deepEqual([...map.keys()], [A, S]);
  assert.equal(map.get(A).admin, true);
  assert.deepEqual(map.get(S).permissions, ['requests_view']);
});

test('request items carry their kind so rules can route them', () => {
  const { items } = buildNeedsAction({ requests: [{ _id: 'r1', type: 'counselling', createdAt: new Date() }], colleges: [{ _id: 'c1', name: 'X', createdAt: new Date() }] });
  assert.equal(items.find((i) => i.id === 'r1').sub, 'counselling');
  assert.equal(items.find((i) => i.id === 'c1').sub, '');
});

test('staff reach "My items" before the admin-only gate; the staff home shows them', () => {
  const routes = read('routes', 'adminRoutes.js');
  const mine = routes.indexOf("router.get('/needs-action/mine', authorizeRoles('admin', 'subadmin')");
  assert.ok(mine > 0 && mine < routes.indexOf("router.use(authorizeRoles('admin'))"));
  const home = fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'src', 'pages', 'subadmin', 'Dashboard.jsx'), 'utf8');
  assert.match(home, /\/admin\/needs-action\/mine/);
});
