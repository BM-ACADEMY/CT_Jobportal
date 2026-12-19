'use strict';
// CT panels (task 5): the CT Requirement page is wired the right way. Static checks (no browser here).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CLIENT = path.join(__dirname, '..', '..', 'client', 'src');
const read = (p) => fs.readFileSync(path.join(CLIENT, p), 'utf8');

describe('CT Requirement page', () => {
  const page = read('pages/admin/CtRequirement.jsx');
  const code = page.replace(/\/\/.*$/gm, '').replace('export default CtRequirement', '');
  it('is its own menu item and route, staff-only with ct_requirement_manage', () => {
    const routes = read('routes/AppRoutes.jsx');
    const i = routes.indexOf('path="/admin/ct-requirement"');
    assert.ok(i > -1);
    assert.match(routes.slice(i, i + 250), /roles=\{\['admin', 'subadmin'\]\} staffPermission="ct_requirement_manage"/);
    assert.match(read('config/staffPermissions.js'), /key: 'ct_requirement_manage'[^\n]*path: '\/admin\/ct-requirement'/);
    assert.match(read('../../server/config/staffPermissions.js'), /key: 'ct_requirement_manage'[^\n]*path: '\/admin\/ct-requirement'/);
    assert.match(read('components/common/Sidebar.jsx'), /path: '\/admin\/ct-requirement'/);
  });
  it('uses only the /ct/requirements API: list, add, edit, status; no delete, no export', () => {
    assert.ok(!/axios\.delete/.test(code));
    assert.ok(!/export|csv|xlsx|window\.print/i.test(code));
    for (const s of ['axios.get(`${API}/ct/requirements`', 'axios.post(`${API}/ct/requirements`', 'axios.patch(`${API}/ct/requirements/${editing._id}`', '/status`']) assert.ok(code.includes(s), s);
  });
  it('has the three statuses, a status filter, and empty, loading, error and 403 states', () => {
    for (const s of ["'Open', 'In Progress', 'Closed'", 'No requirements yet', 'Loader2', 'does not include this page', 'Add requirement']) assert.ok(code.includes(s), s);
  });
  it('a failed save keeps what was typed and shows the server message', () => {
    assert.match(code, /setFormError\(err\.response\?\.data\?\.msg/);
    assert.ok(!/setForm\(EMPTY_FORM\)[\s\S]{0,80}catch/.test(code));
  });
  it('the form limits match the API (title 120, notes 2000, openings 1 to 10000, location 100)', () => {
    for (const s of ['maxLength={120}', 'maxLength={2000}', 'max="10000"', 'maxLength={100}']) assert.ok(code.includes(s), s);
  });
});

describe('Matches and Shortlisted inside a requirement', () => {
  const cand = read('pages/admin/CtCandidates.jsx');
  const code = cand.replace(/\/\/.*$/gm, '').replace('export default CtCandidates', '');
  it('the requirement page opens them per requirement', () => {
    const page = read('pages/admin/CtRequirement.jsx');
    assert.match(page, /import CtCandidates from '\.\/CtCandidates'/);
    assert.match(page, /<CtCandidates requirement=\{r\} \/>/);
  });
  it('has the two tabs and uses only the CT API: match, shortlist add and remove, resume link', () => {
    for (const s of ["'Matches'", "'Shortlisted'", '/ct/match', '/shortlist`', '/ct/candidates/${userId}/resume']) assert.ok(code.includes(s), s);
  });
  it('the resume opens through a fresh signed link; the raw resume address is not used; no export', () => {
    assert.ok(!/resumeUrl/.test(code));
    assert.ok(!/href=/.test(code));
    assert.ok(!/export|csv|xlsx|window\.print/i.test(code));
  });
  it('shows empty, loading and error states', () => {
    for (const s of ['No matching profiles', 'Nobody shortlisted yet', 'Loader2', 'setError']) assert.ok(code.includes(s), s);
  });
});
