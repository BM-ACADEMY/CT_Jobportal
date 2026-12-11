const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanCollegeRole } = require('../utils/collegeRole');

test('principal is saved as Principal, in any letter case', () => {
  assert.equal(cleanCollegeRole('principal'), 'Principal');
  assert.equal(cleanCollegeRole(' PRINCIPAL '), 'Principal');
});

test('tpo, blank, missing and unknown values are saved as TPO', () => {
  for (const v of ['tpo', 'TPO', '', undefined, null, 'admin', 'owner', {}, 5]) {
    assert.equal(cleanCollegeRole(v), 'TPO');
  }
});
