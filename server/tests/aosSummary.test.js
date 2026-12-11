const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { keyOk, buildSummary } = require('../utils/aosSummary');

test('key check: needs the right key, and no key set means nobody gets in', () => {
  assert.equal(keyOk('secret-1', 'secret-1'), true);
  assert.equal(keyOk('secret-2', 'secret-1'), false);
  assert.equal(keyOk('', 'secret-1'), false);
  assert.equal(keyOk(undefined, 'secret-1'), false);
  assert.equal(keyOk('anything', ''), false);
  assert.equal(keyOk('anything', undefined), false);
});

test('summary has counts per stage and overdue, and nothing personal', () => {
  const now = new Date('2026-12-20T06:00:00Z');
  const s = buildSummary([
    { stage: 'lead', nextActionDate: new Date('2026-12-10'), name: 'Hidden Name', phone: '999' },
    { stage: 'interested' }, { stage: 'lost', nextActionDate: new Date('2026-12-01') },
  ], now);
  assert.equal(s.total, 3);
  assert.equal(s.overdue, 1);
  assert.equal(s.stages.find((x) => x.key === 'lead').count, 1);
  assert.equal(s.stages.length, 10);
  assert.ok(!JSON.stringify(s).includes('Hidden Name') && !JSON.stringify(s).includes('999'));
});

test('route: off without the env key, selects only counts', () => {
  const r = fs.readFileSync(path.join(__dirname, '../routes/publicRoutes.js'), 'utf8');
  const body = r.slice(r.indexOf("router.get('/aos/fair-summary'"));
  assert.ok(body.indexOf('AOS_SUMMARY_KEY') < body.indexOf('FairOrganiser'));
  assert.match(body, /select\('stage nextActionDate'\)/);
});
