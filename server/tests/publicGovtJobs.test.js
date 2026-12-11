const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../utils/publicGovtJobs');

test('filters are trimmed, cut and page is kept in range', () => {
  assert.deepEqual(g.cleanFilters({ q: '  clerk   post ', dept: ' TNPSC ', page: '3' }), { q: 'clerk post', dept: 'TNPSC', page: 3 });
  assert.equal(g.cleanFilters({ page: '-4' }).page, 1);
  assert.equal(g.cleanFilters({ page: '9999' }).page, 50);
  assert.equal(g.cleanFilters({ q: 'x'.repeat(500) }).q.length, 60);
  assert.deepEqual(g.cleanFilters({ q: { $ne: 1 } }).q, '[object Object]'.slice(0, 60)); // objects become plain text, never operators
});

test('only watched government pages can be listed', () => {
  const c = g.buildConditions({ q: '', dept: '' }, ['TNPSC', 'UPSC']);
  assert.deepEqual(c[0], { 'externalApply.sourceName': { $in: ['TNPSC', 'UPSC'] } });
  const d = g.buildConditions({ q: '', dept: 'Random Site' }, ['TNPSC']);
  assert.deepEqual(d[0], { 'externalApply.sourceName': { $in: [] } }); // a made-up department matches nothing
  const e = g.buildConditions({ q: '', dept: 'TNPSC' }, ['TNPSC', 'UPSC']);
  assert.deepEqual(e[0], { 'externalApply.sourceName': { $in: ['TNPSC'] } });
});

test('search text cannot become a regex pattern', () => {
  const c = g.buildConditions({ q: '.*(a+)+$', dept: '' }, ['TNPSC']);
  const re = c[1].$or[0].title;
  assert.ok(re.test('.*(a+)+$'));
  assert.ok(!re.test('aaaa'));
});

test('shaped job has only public fields', () => {
  const s = g.shapeJob({ _id: 'x', title: 'Clerk', externalApply: { url: 'https://secret.example', employerName: 'TNPSC', sourceName: 'TNPSC recruitment' }, location: 'Chennai', vacancies: 12, description: 'a  b', sponsoredNote: 'private' });
  assert.equal(s.department, 'TNPSC');
  assert.equal(s.summary, 'a b');
  assert.ok(!JSON.stringify(s).includes('secret.example'));
  assert.ok(!('sponsoredNote' in s));
});
