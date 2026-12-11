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
