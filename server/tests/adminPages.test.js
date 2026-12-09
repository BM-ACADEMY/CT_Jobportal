// V2-22: the admin page list must cover every admin menu item and every route an admin can reach,
// so a new admin page or route can never be missed (it would be open to, or lost for, the second admin).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { PAGES, PAGE_KEYS, pagesForApi, pageForUiPath, ALWAYS_API, NEVER_API, neededLevel, publicPages } = require('../config/adminPages');
const { adminRoutes } = require('../utils/adminRouteList');

const sample = (p) => p.replace(/:[^/]+/g, 'x1');

test('every admin menu item has a page', () => {
  const sidebar = fs.readFileSync(path.join(__dirname, '..', '..', 'client', 'src', 'components', 'common', 'Sidebar.jsx'), 'utf8');
  const block = sidebar.slice(sidebar.indexOf('  admin: ['), sidebar.indexOf('\n  ],', sidebar.indexOf('  admin: [')));
  const menuPaths = [...block.matchAll(/path: '(\/admin\/[^']+)'/g)].map((m) => m[1]).filter((p) => p !== '/admin/subscriptions');
  assert.ok(menuPaths.length >= 40, `found ${menuPaths.length} admin menu items`);
  for (const p of menuPaths) assert.ok(pageForUiPath(p), `menu item ${p} is not in config/adminPages.js`);
});

test('every route an admin can reach belongs to a page (or is own-account / Owner-only)', () => {
  const routes = adminRoutes();
  assert.ok(routes.length > 100, `found ${routes.length} admin routes`);
  const missing = routes.filter((r) => {
    const p = sample(r.path);
    return !pagesForApi(p).length && !ALWAYS_API.some(([m, a]) => m === r.method && a === p) && !NEVER_API.some((n) => p === n || p.startsWith(`${n}/`));
  });
  assert.deepEqual(missing.map((r) => `${r.method} ${r.path}`), [], 'add these routes to a page in config/adminPages.js');
});

test('page keys are unique and the Owner-only pages are Admins and Staff', () => {
  assert.equal(new Set(PAGE_KEYS).size, PAGE_KEYS.length);
  assert.deepEqual(PAGES.filter((p) => p.never).map((p) => p.key).sort(), ['admins', 'staff']);
});

test('levels: read = view, change = edit, delete and CSV = full', () => {
  assert.equal(neededLevel('GET', '/admin/users'), 'view');
  assert.equal(neededLevel('POST', '/admin/users'), 'edit');
  assert.equal(neededLevel('PATCH', '/admin/users/1'), 'edit');
  assert.equal(neededLevel('DELETE', '/admin/users/1'), 'full');
  assert.equal(neededLevel('GET', '/admin/brand-leads', { format: 'csv' }), 'full');
  assert.equal(neededLevel('GET', '/applications/export/1'), 'full');
});

test('sub pages map to their page; the browser list has no server paths', () => {
  assert.equal(pageForUiPath('/admin/users/123').key, 'users');
  assert.equal(pageForUiPath('/admin/subscriptions/buyers/9').key, 'subscribers');
  assert.equal(pageForUiPath('/admin/jobs/1/applicants').key, 'jobs');
  assert.equal(pageForUiPath('/admin/subscriptions'), null, 'a redirect, not a page');
  assert.ok(publicPages().every((p) => !('api' in p)));
});
