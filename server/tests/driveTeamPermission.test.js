const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { organiserIdsFor } = require('../utils/driveOwners');
const { KEY, filter } = require('../scripts/grantWalkInDrives');
const { TEAM_PERMISSION_KEYS } = require('../config/teamPermissions');

const fakeUser = (me, mates) => ({
  findById: () => ({ select: () => ({ lean: async () => me }) }),
  find: () => ({ select: () => ({ lean: async () => mates }) }),
});
const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);

test('free drives count across the whole company, solo people count alone', async () => {
  const ids = await organiserIdsFor(A, fakeUser({ company: 'co1' }, [{ _id: A }, { _id: B }, { _id: C }]));
  assert.deepEqual(ids.sort(), [A, B, C]);
  assert.deepEqual(await organiserIdsFor(A, fakeUser({}, [])), [A]);
  assert.deepEqual(await organiserIdsFor(A, fakeUser(null, [])), [A]);
});

test('the new permission exists and the grant script targets only team recruiters without it', () => {
  assert.ok(TEAM_PERMISSION_KEYS.includes('walk_in_drives'));
  assert.equal(KEY, 'walk_in_drives');
  assert.deepEqual(filter(), { isTeamManaged: true, teamPermissions: { $ne: 'walk_in_drives' } });
});

test('every company drive and fair route carries the gate (read from the route files)', () => {
  const drives = fs.readFileSync(path.join(__dirname, '../routes/drives.js'), 'utf8');
  assert.match(drives, /const org = \[verifyToken, authorizeRoles\('company', 'recruiter'\), requireTeamPermission\('walk_in_drives'\)\]/);
  const organiserRoutes = drives.split('\n').filter((l) => /^router\.(get|post|patch)\('\/mine/.test(l) || /^router\.post\('\/',/.test(l));
  assert.equal(organiserRoutes.length, 10);
  assert.ok(organiserRoutes.every((l) => l.includes('...org')));
  const fairs = fs.readFileSync(path.join(__dirname, '../routes/jobFairs.js'), 'utf8');
  const ownRoutes = fairs.split('\n').filter((l) => l.includes("authorizeRoles('company', 'recruiter')"));
  assert.equal(ownRoutes.length, 4);
  assert.ok(ownRoutes.every((l) => l.includes('fairTeam')));
});

// The gate itself (spec V2-23 T1 "done when"): a team recruiter without the tick gets 403 on POST /api/drives,
// with it the request goes on; owners and solo recruiters are never stopped. req.teamMember stands in for the database row.
const { requireTeamPermission } = require('../middlewares/teamPermission');
const runGate = async (user, teamMember) => {
  const gate = requireTeamPermission('walk_in_drives');
  const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  let passed = false;
  await gate({ user, teamMember }, res, () => { passed = true; });
  return { passed, code: res.code, body: res.body };
};

test('a team recruiter without the tick is refused with 403', async () => {
  const r = await runGate({ id: A, role: 'recruiter' }, { isTeamManaged: true, teamPermissions: ['messages'] });
  assert.equal(r.passed, false);
  assert.equal(r.code, 403);
  assert.equal(r.body.permission, 'walk_in_drives');
});

test('a team recruiter with the tick goes through', async () => {
  assert.equal((await runGate({ id: A, role: 'recruiter' }, { isTeamManaged: true, teamPermissions: ['walk_in_drives'] })).passed, true);
});

test('company owners and solo recruiters are not affected', async () => {
  assert.equal((await runGate({ id: A, role: 'company' }, undefined)).passed, true);
  assert.equal((await runGate({ id: A, role: 'recruiter' }, { isTeamManaged: false, teamPermissions: [] })).passed, true);
});

test('the grant script connects with the same variable as the server (MONGODB_URI)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../scripts/grantWalkInDrives.js'), 'utf8');
  assert.match(src, /process\.env\.MONGODB_URI/);
  assert.doesNotMatch(src, /process\.env\.MONGO_URI\b/);
});

test('the drive and job fair pages also turn away a team recruiter without the tick', () => {
  const routes = fs.readFileSync(path.join(__dirname, '../../client/src/routes/AppRoutes.jsx'), 'utf8');
  for (const p of ['/company/drives', '/company/drives/:id', '/company/job-fairs']) {
    const line = routes.split('\n').find((l) => l.includes(`path="${p}"`));
    assert.ok(line && line.includes('permissionKey="walk_in_drives"'), p);
  }
});
