// Lists every API route an admin can reach: [{ method, path }] with the full path after /api
// (e.g. 'GET /admin/users/:id'). Used by the admin page list test (config/adminPages.js), so a new admin
// route that is not on any page makes the test fail. Read-only: it only looks at the route files.
const fs = require('fs');
const path = require('path');

// The routers mounted in index.js, read from the app.use('/api/...') lines so this never drifts.
const mounts = () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  const vars = {};
  for (const m of src.matchAll(/const (\w+) = require\('\.\/routes\/([\w.-]+)'\)/g)) vars[m[1]] = m[2];
  const out = [];
  for (const m of src.matchAll(/app\.use\('\/api(\/[\w./-]*)',\s*(?:require\('\.\/routes\/([\w.-]+)'\)|(\w+))\)/g)) {
    const file = m[2] || vars[m[3]];
    if (file) out.push({ prefix: m[1], file });
  }
  return out;
};

const { isAdmin } = require('../middlewares/authMiddleware');
const adminGuard = (fn) => fn === isAdmin || (Array.isArray(fn?.roles) && fn.roles.includes('admin')) || Array.isArray(fn?.staffPermissionKeys);
const anyGuard = (fn) => fn === isAdmin || Array.isArray(fn?.roles) || Array.isArray(fn?.staffPermissionKeys);

const walk = (router, prefix, guardedAbove, out) => {
  let guarded = guardedAbove; // null = no role check yet; true/false = an admin can / cannot pass
  for (const layer of router.stack || []) {
    if (layer.route) {
      const handles = layer.route.stack.map((l) => l.handle);
      const own = handles.filter(anyGuard);
      const reachable = own.length ? own.some(adminGuard) : guarded === true;
      if (reachable) {
        for (const method of Object.keys(layer.route.methods)) {
          const p = `${prefix}${layer.route.path === '/' ? '' : layer.route.path}` || '/';
          out.push({ method: method.toUpperCase(), path: p });
        }
      }
    } else if (layer.name === 'router' && layer.handle?.stack) {
      const sub = layer.regexp?.source?.match(/^\^\\\/([\w-]+)/);
      walk(layer.handle, `${prefix}${sub ? `/${sub[1]}` : ''}`, guarded, out);
    } else if (anyGuard(layer.handle)) {
      guarded = adminGuard(layer.handle);
    }
  }
};

const adminRoutes = () => {
  const out = [];
  for (const { prefix, file } of mounts()) {
    let router;
    try { router = require(`../routes/${file}`); } catch { continue; }
    walk(router, prefix, null, out);
  }
  return out;
};

module.exports = { adminRoutes, mounts };
