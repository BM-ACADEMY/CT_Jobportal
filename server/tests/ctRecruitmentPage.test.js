'use strict';
// CT panels (task 3): the CT Recruitment page is wired the right way. Static checks on the client source
// (no browser here); a real Telecaller login on staging is still needed.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CLIENT = path.join(__dirname, '..', '..', 'client', 'src');
const read = (p) => fs.readFileSync(path.join(CLIENT, p), 'utf8');

describe('CT Recruitment page', () => {
  const page = read('pages/admin/CtRecruitment.jsx');
  it('route is staff-only and needs ct_recruitment_view', () => {
    const routes = read('routes/AppRoutes.jsx');
    const i = routes.indexOf('path="/admin/ct-recruitment"');
    assert.ok(i > -1);
    assert.match(routes.slice(i, i + 250), /roles=\{\['admin', 'subadmin'\]\} staffPermission="ct_recruitment_view"/);
  });
  it('the Telecaller menu comes from the permission path; admin has its own entry', () => {
    assert.match(read('config/staffPermissions.js'), /key: 'ct_recruitment_view'[^\n]*path: '\/admin\/ct-recruitment'/);
    assert.match(read('components/common/Sidebar.jsx'), /path: '\/admin\/ct-recruitment'/);
  });
  it('the menu path is the same on the server copy', () => {
    assert.match(read('../../server/config/staffPermissions.js'), /key: 'ct_recruitment_view'[^\n]*path: '\/admin\/ct-recruitment'/);
  });
  it('uses only the /ct API, read-only (GET), with no export or download', () => {
    assert.ok(!/axios\.(post|put|patch|delete)/.test(page));
    const code = page.replace(/\/\/.*$/gm, '').replace('export default CtRecruitment', '');
    assert.ok(!/export|csv|xlsx|download|window\.print/i.test(code));
    assert.match(page, /\/ct\/applications/);
  });
  it('View resume asks for a fresh signed link; the raw resume address is never used in a link', () => {
    assert.match(page, /\/ct\/applications\/\$\{id\}\/resume/);
    assert.ok(!/href=\{[^}]*resume/i.test(page));
    assert.ok(!/resumeUrl/.test(page));
  });
  it('has filters, sorting, paging, and empty, loading, error and 403 states', () => {
    for (const s of ['jobTitle', 'status', 'from', 'to', 'location', 'search', 'sortBy', 'Previous', 'Next', 'No applications match', 'Loader2', 'does not include this page']) assert.ok(page.includes(s), s);
  });
});
