const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '../../client/src/utils/placeNames.js')).href);

test('spellings of one town share one name', async () => {
  const { canonicalPlace } = await load();
  assert.equal(canonicalPlace('Pondicherry'), 'Puducherry');
  assert.equal(canonicalPlace('  pondy '), 'Puducherry');
  assert.equal(canonicalPlace('Trichy'), 'Tiruchirappalli');
  assert.equal(canonicalPlace('madras'), 'Chennai');
  assert.equal(canonicalPlace('Kovai'), 'Coimbatore');
  assert.equal(canonicalPlace('some village'), 'Some Village');
});

test('place box: Pondy finds Pondicherry and Puducherry jobs, not other towns', async () => {
  const { jobInPlace } = await load();
  assert.equal(jobInPlace('Pondicherry, Tamil Nadu', 'Pondy'), true);
  assert.equal(jobInPlace('Puducherry', 'pondicherry'), true);
  assert.equal(jobInPlace('Karaikal, Puducherry', 'Pondy'), true); // the place text names Puducherry
  assert.equal(jobInPlace('Chennai', 'Pondy'), false);
  assert.equal(jobInPlace('Trichy', 'Tiruchirappalli'), true);
});

test('unknown town returns null so the normal typo-tolerant search runs', async () => {
  const { jobInPlace, spellingsFor } = await load();
  assert.equal(jobInPlace('Salem', 'Salem'), null);
  assert.equal(spellingsFor('Salem'), null);
});
