// Two kinds of admin login: "owner" (full power, the default for every existing admin) and "limited"
// (the level a newly invited admin gets; the second admin login, V2-22).
// A Limited admin sees every admin page, but each page is locked until an Owner approves it at a level:
// view (read), edit (add and change) or full (also delete and CSV export). See config/adminPages.js.
// Admin and staff management and the 2-step login switch stay Owner-only even with Full access.
// The check runs in verifyToken, authorizeRoles('admin'), isAdmin and requireAdminOr, so every route is covered.
const { decide, labelOf } = require('../config/adminPages');

const levelOf = (admin) => (admin && admin.level === 'limited' ? 'limited' : 'owner');
const pathOf = (req) => `${req.baseUrl || ''}${req.path || ''}`.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
const accessOf = (admin) => {
  const a = admin && admin.pageAccess;
  if (!a) return {};
  return a instanceof Map ? Object.fromEntries(a) : { ...a };
};

const LEVEL_WORD = { view: 'View only', edit: 'Edit', full: 'Full access' };
const messageFor = (d) => {
  if (d.reason === 'owner only') return 'Only the Owner can do this.';
  if (d.reason === 'not on any page') return 'Your admin access is limited. Ask the Owner to do this.';
  const label = d.page ? labelOf(d.page.key) : 'this page';
  if (!d.have || d.have === 'none') return `You don't have access to "${label}" yet. Open the page and tap "Get access from admin".`;
  return `Your access to "${label}" is ${LEVEL_WORD[d.have]}. Ask the admin for ${LEVEL_WORD[d.needed]}.`;
};

// Resolves with true when the request may continue; otherwise it has already answered 403.
const checkLimited = async (req, res) => {
  if (!req.user || req.user.role !== 'admin') return true;
  if (!/^[a-f0-9]{24}$/i.test(String(req.user.id))) return true;
  try {
    if (req.adminAccount === undefined) {
      const Admin = require('../models/Admin'); // loaded on use so the rules can be tested without a database
      req.adminAccount = await Admin.findById(req.user.id).select('level pageAccess').lean() || null;
    }
    req.adminLevel = levelOf(req.adminAccount);
    if (req.adminLevel !== 'limited') return true;
    const d = decide({ method: req.method, path: pathOf(req), query: req.query, access: accessOf(req.adminAccount) });
    if (d.ok) return true;
    res.status(403).json({ msg: messageFor(d), limited: true, page: d.page?.key || null, needed: d.needed || null, have: d.have || null });
    return false;
  } catch (e) {
    console.error('Admin level check failed:', e.message);
    res.status(503).json({ msg: 'Service temporarily unavailable' });
    return false;
  }
};

module.exports = { checkLimited, levelOf, pathOf, accessOf, messageFor };
