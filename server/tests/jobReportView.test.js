const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { shapeReports, LABELS } = require('../utils/jobReportView');
const REASONS = ['asks_for_money', 'fake_company', 'wrong_details', 'inappropriate', 'other'];
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('admin sees the reason in plain words, the note, the date, and only a first name', () => {
  const out = shapeReports([{ _id: 'r1', reason: 'inappropriate', note: 'Rude words in description', reporter: { name: 'Priya Raman', email: 'p@x.com', phone: '999' }, createdAt: '2026-12-01T00:00:00Z' }]);
  assert.deepEqual(out, [{ id: 'r1', reason: 'inappropriate', reasonLabel: 'Vulgar, abusive or adult content', note: 'Rude words in description', reporter: 'Priya', createdAt: '2026-12-01T00:00:00Z' }]);
  assert.ok(!JSON.stringify(out).includes('p@x.com') && !JSON.stringify(out).includes('999'));
  assert.equal(shapeReports([{ _id: 'r2', reason: 'zzz' }])[0].reporter, 'A job seeker');
});
test('every report reason has a plain label', () => {
  REASONS.forEach((r) => assert.ok(LABELS[r], r));
  assert.deepEqual(shapeReports([]), []);
});
test('the reports route is in the admin routes, and the fair gives the wording reason before the money reason', () => {
  assert.match(read('routes/adminRoutes.js'), /router\.get\('\/jobs\/:id\/reports'/);
  const c = read('controllers/jobFairController.js');
  const body = c.slice(c.indexOf('const submitFair'), c.indexOf('const myFairs'));
  assert.ok(body.indexOf('inappropriateText') > -1 && body.indexOf('inappropriateText') < body.indexOf('jobScamFlags('));
  assert.match(body, /wording is vulgar, abusive or adult/);
  assert.match(body, /must be free for job seekers/);
});
