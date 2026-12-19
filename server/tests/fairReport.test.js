const test = require('node:test');
const assert = require('node:assert/strict');
const fr = require('../utils/fairReport');

const fair = { title: 'Puducherry <Job> Fair', organiserName: 'District Office', date: '2026-12-20T00:00:00Z', venue: { name: 'Town Hall', city: 'Puducherry' }, outcome: { interviews: 40, offers: 12, note: 'Good turnout' } };

test('outcome: whole numbers only, offers cannot beat interviews, blank clears', () => {
  assert.deepEqual(fr.cleanOutcome({ interviews: '40', offers: 12, note: '  ok  ' }).data, { interviews: 40, offers: 12, note: 'ok' });
  assert.ok(fr.cleanOutcome({ interviews: -1 }).error);
  assert.ok(fr.cleanOutcome({ offers: 'many' }).error);
  assert.ok(fr.cleanOutcome({ interviews: 5, offers: 9 }).error);
  assert.equal(fr.cleanOutcome({ interviews: '' }).data.interviews, null);
  assert.equal(fr.cleanOutcome({ note: 'x'.repeat(900) }).data.note.length, 500);
});

test('report uses real counts and leaves untracked numbers empty, never guessed', () => {
  const r = fr.buildReport({ ...fair, outcome: {} }, { going: 120, checkedIn: 85, stallsRequested: 6, stallsApproved: 5, stallsCheckedIn: 4 });
  assert.equal(r.going, 120);
  assert.equal(r.checkedIn, 85);
  assert.equal(r.interviews, null);
  assert.equal(r.offers, null);
  assert.deepEqual(r.stalls, { requested: 6, approved: 5, checkedIn: 4 });
});

test('email text is escaped and shows only what is known', () => {
  const full = fr.reportHtml(fr.buildReport(fair, { going: 10, checkedIn: 8 }));
  assert.ok(full.includes('Puducherry &lt;Job&gt; Fair'));
  assert.ok(!full.includes('<Job>'));
  assert.ok(full.includes('Interviews held') && full.includes('Offers made') && full.includes('Good turnout'));
  const bare = fr.reportHtml(fr.buildReport({ ...fair, outcome: {} }, { going: 10, checkedIn: 8 }));
  assert.ok(!bare.includes('Interviews held') && !bare.includes('Offers made'));
});

test('organiser email must look like an address', () => {
  assert.equal(fr.okEmail('a@b.com'), true);
  assert.equal(fr.okEmail('nope'), false);
  assert.equal(fr.okEmail(''), false);
});
