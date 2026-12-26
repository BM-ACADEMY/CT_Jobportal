// V2-22: every admin page, for page-by-page access of Limited admins (the second admin login).
// A Limited admin sees every page in the menu; each one is locked until the owner approves it at a level:
//   view = open and read (GET); edit = also add and change (POST, PUT, PATCH); full = also delete and CSV export.
// `paths` are the menu paths (a path and everything under it). `api` are the server paths the page uses
// (after /api; a prefix match on whole path segments). A path can belong to several pages; approval of any
// of them is enough. `never: true` pages stay Owner-only even with Full access (Kamar, 9 Dec 2026).
// tests/adminPages.test.js fails if an admin menu item or an admin-only server route is not on this list.
const PAGES = [
  // Daily
  { key: 'dashboard', label: 'Command Center', group: 'Daily', paths: ['/admin/dashboard'], api: ['/admin/dashboard-stats', '/admin/recommendations/summary', '/admin/email-report'] },
  { key: 'needs_action', label: 'Needs action', group: 'Daily', paths: ['/admin/needs-action'], api: ['/admin/needs-action'] },
  { key: 'requests', label: 'Requests', group: 'Daily', paths: ['/admin/requests'], api: ['/requests/admin'] },
  { key: 'whatsapp', label: 'WhatsApp', group: 'Daily', paths: ['/admin/whatsapp'], api: ['/admin/whatsapp'] },
  { key: 'tickets', label: 'Support Tickets', group: 'Daily', paths: ['/admin/tickets'], api: ['/tickets/admin', '/messages'] },
  { key: 'messages', label: 'Messages', group: 'Daily', paths: ['/admin/messages'], api: ['/messages'] },
  { key: 'colleges', label: 'College Verification', group: 'Daily', paths: ['/admin/colleges'], api: ['/college/admin', '/college/students', '/admin/colleges/:id/logo'] },
  { key: 'college_funnel', label: 'College Funnel', group: 'Daily', paths: ['/admin/college-funnel'], api: ['/admin/college-funnel', '/admin/student-pack-info', '/admin/colleges/:id/student-pack', '/admin/colleges/:id/trial'] },
  { key: 'duplicate_colleges', label: 'Duplicate Colleges', group: 'Daily', paths: ['/admin/duplicate-colleges'], api: ['/admin/college-duplicates', '/admin/colleges/merge'] },
  { key: 'balance_board', label: 'Balance Board', group: 'Daily', paths: ['/admin/balance-board'], api: ['/admin/balance-board'] },
  // Money (approved like any other page)
  { key: 'plans', label: 'Plans', group: 'Money', paths: ['/admin/subscriptions/plans'], api: ['/subscriptions'] },
  { key: 'renewals', label: 'Renewals', group: 'Money', paths: ['/admin/subscriptions/renewals'], api: ['/payments/admin/renewals'] },
  { key: 'refunds', label: 'Refunds', group: 'Money', paths: ['/admin/subscriptions/refunds'], api: ['/payments/admin/refunds'] },
  { key: 'subscribers', label: 'Subscribers', group: 'Money', paths: ['/admin/subscriptions/buyers'], api: ['/payments/admin/buyers'] },
  { key: 'pay_per', label: 'Pay-per-use Items', group: 'Money', paths: ['/admin/subscriptions/pay-per'], api: ['/pay-per/features'] },
  { key: 'coupons', label: 'Coupons', group: 'Money', paths: ['/admin/subscriptions/coupons'], api: ['/coupons'] },
  { key: 'job_limits', label: 'Job limits', group: 'Money', paths: ['/admin/job-limits'], api: ['/admin/job-limits'] },
  { key: 'payment_history', label: 'Payment History', group: 'Money', paths: ['/admin/payment-history'], api: ['/payments/admin/all'] },
  { key: 'spend', label: 'Spend and income', group: 'Money', paths: ['/admin/spend'], api: ['/admin/spend'] },
  { key: 'advisor', label: 'Business Advisor', group: 'Money', paths: ['/admin/advisor'], api: ['/admin/advisor'] },
  // Growth
  { key: 'users', label: 'Users', group: 'Growth', paths: ['/admin/users'], api: ['/admin/users', '/admin/roles', '/messages'] },
  { key: 'jobs', label: 'Jobs', group: 'Growth', paths: ['/admin/jobs'], api: ['/admin/jobs', '/applications'] },
  { key: 'companies', label: 'Companies', group: 'Growth', paths: ['/admin/companies'], api: ['/admin/companies', '/admin/company-proofs'] },
  { key: 'web_jobs', label: 'Web jobs', group: 'Growth', paths: ['/admin/web-jobs'], api: ['/admin/external-jobs'] },
  { key: 'drives', label: 'Walk-in Drives', group: 'Growth', paths: ['/admin/drives'], api: ['/admin/drives'] },
  { key: 'job_fairs', label: 'Job Fairs', group: 'Growth', paths: ['/admin/job-fairs'], api: ['/job-fairs/admin'] },
  { key: 'fair_pipeline', label: 'Fair organisers', group: 'Growth', paths: ['/admin/fair-organisers'], api: ['/admin/fair-organisers'] },
  { key: 'govt_jobs', label: 'Government jobs', group: 'Growth', paths: ['/admin/govt-jobs'], api: ['/admin/govt-notices'] },
  { key: 'agents', label: 'AI agents', group: 'Growth', paths: ['/admin/agents'], api: ['/admin/agents', '/admin/daily-posts', '/admin/autopilot', '/admin/outreach'] },
  { key: 'applications', label: 'Applications', group: 'Growth', paths: ['/admin/applications'], api: ['/admin/applications', '/applications'] },
  { key: 'activity', label: 'Daily activity', group: 'Growth', paths: ['/admin/activity'], api: ['/admin/activity', '/admin/otp-stats', '/admin/email-report'] },
  { key: 'growth', label: 'Signup sources', group: 'Growth', paths: ['/admin/growth'], api: ['/admin/growth', '/admin/free-ai'] },
  { key: 'brand_leads', label: 'Brand Leads', group: 'Growth', paths: ['/admin/brand-leads'], api: ['/admin/brand-leads'] },
  { key: 'reviews', label: 'Reviews', group: 'Growth', paths: ['/admin/reviews'], api: ['/reviews/admin'] },
  { key: 'feedback', label: 'Feedback', group: 'Growth', paths: ['/admin/feedback'], api: ['/feedback/admin'] },
  { key: 'blog', label: 'Blog posts', group: 'Growth', paths: ['/admin/blog'], api: ['/admin/blog-posts', '/admin/blog-images'] },
  { key: 'skill_tests', label: 'Skill tests', group: 'Growth', paths: ['/admin/skill-tests'], api: ['/admin/skill-tests'] },
  // Setup
  { key: 'services', label: 'All Services', group: 'Setup', paths: ['/admin/services'], api: ['/admin/services-overview'] },
  { key: 'settings', label: 'Settings', group: 'Setup', paths: ['/admin/settings'], api: ['/settings'] },
  { key: 'staff', label: 'Staff', group: 'Setup', paths: ['/admin/staff'], api: ['/admin/staff'], never: true },
  { key: 'admins', label: 'Admins', group: 'Setup', paths: ['/admin/admins'], api: ['/admin/admins', '/admin/page-access/admins', '/admin/page-access/requests'], never: true },
];

// Owner-only whatever is approved: the 2-step login switch (security), admin and staff management above.
const NEVER_API = ['/admin/2fa'];

// Every admin, Limited or not: their own account, the menu badges, and asking for access.
const ALWAYS_API = [
  ['GET', '/admin/menu-counts'], ['PUT', '/admin/profile'], ['PATCH', '/admin/change-password'], ['POST', '/admin/verify-email-otp'],
  ['GET', '/admin/page-access/me'], ['POST', '/admin/page-access/request'],
];
// Shared, non-admin actions a signed-in Limited admin may take (bell, sign-out, phone alerts).
const ALWAYS_SHARED_PREFIXES = ['/notifications', '/auth', '/push'];

const LEVELS = ['view', 'edit', 'full'];
const rank = (level) => LEVELS.indexOf(level) + 1; // none = 0

// '/admin/colleges/:id/logo' -> matches '/admin/colleges/123/logo' and anything under it.
const toRegex = (prefix) => new RegExp(`^${prefix.split('/').map((s) => (s.startsWith(':') ? '[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/')}(/|$)`);
const PAGE_API = PAGES.map((p) => ({ page: p, res: p.api.map(toRegex) }));
const matches = (res, path) => res.some((re) => re.test(path));

const pagesForApi = (path) => PAGE_API.filter((x) => matches(x.res, path)).map((x) => x.page);
const pageForUiPath = (uiPath) => {
  const p = String(uiPath || '').split('?')[0].replace(/\/+$/, '');
  // The longest matching menu path wins (e.g. /admin/subscriptions/plans before /admin/subscriptions).
  let best = null;
  for (const page of PAGES) for (const base of page.paths) {
    if ((p === base || p.startsWith(`${base}/`)) && (!best || base.length > best.len)) best = { page, len: base.length };
  }
  return best ? best.page : null;
};

// Which level a request needs: reading = view, changing = edit, deleting or a CSV export = full.
const neededLevel = (method, path, query = {}) => {
  if (String(method).toUpperCase() === 'DELETE') return 'full';
  if ((query && String(query.format).toLowerCase() === 'csv') || /\/export(\/|$)/.test(path)) return 'full';
  return String(method).toUpperCase() === 'GET' ? 'view' : 'edit';
};

const isAlways = (method, path) => ALWAYS_API.some(([m, p]) => m === String(method).toUpperCase() && path === p);
const isNever = (path) => NEVER_API.some((p) => toRegex(p).test(path));
const isSharedAlways = (path) => ALWAYS_SHARED_PREFIXES.some((p) => toRegex(p).test(path));

// The decision for one request by a Limited admin.
// access: { pageKey: 'view' | 'edit' | 'full' }. Returns { ok, page?, needed?, have?, reason }.
const decide = ({ method, path, query, access = {} }) => {
  if (isAlways(method, path)) return { ok: true, reason: 'own account' };
  if (isNever(path)) return { ok: false, reason: 'owner only' };
  const pages = pagesForApi(path);
  if (!pages.length) {
    // Not part of any admin page: public reads are fine, shared basics are fine, anything else is refused.
    if (String(method).toUpperCase() === 'GET' || isSharedAlways(path)) return { ok: true, reason: 'not an admin page' };
    return { ok: false, reason: 'not on any page' };
  }
  const needed = neededLevel(method, path, query);
  const usable = pages.filter((p) => !p.never);
  if (!usable.length) return { ok: false, page: pages[0], reason: 'owner only' };
  const best = usable.reduce((a, p) => (rank(access[p.key]) > rank(access[a.key]) ? p : a), usable[0]);
  const have = access[best.key] || 'none';
  return rank(have) >= rank(needed) ? { ok: true, page: best, needed, have, reason: 'approved' } : { ok: false, page: best, needed, have, reason: 'not approved' };
};

const PAGE_KEYS = PAGES.map((p) => p.key);
const GRANTABLE_KEYS = PAGES.filter((p) => !p.never).map((p) => p.key);
const labelOf = (key) => PAGES.find((p) => p.key === key)?.label || key;
// What the browser needs: the page list without the server paths.
const publicPages = () => PAGES.map(({ key, label, group, paths, never }) => ({ key, label, group, paths, never: !!never }));

module.exports = { PAGES, PAGE_KEYS, GRANTABLE_KEYS, LEVELS, NEVER_API, ALWAYS_API, decide, neededLevel, pagesForApi, pageForUiPath, labelOf, publicPages, rank };
