const test = require('node:test');
const assert = require('node:assert/strict');
const d = require('../utils/govtDigest');

test('official links pass, job-site copies are dropped', () => {
  assert.equal(d.isOfficial('https://www.tnpsc.gov.in/x.pdf'), true);
  assert.equal(d.isOfficial('https://recruitment.py.gov.in/a'), true);
  assert.equal(d.isOfficial('https://rrbcdg.gov.in/notice'), true);
  assert.equal(d.isOfficial('https://freejobalert.com/tnpsc'), false);
  assert.equal(d.isOfficial('https://tnpsc.gov.in.evil.com/x'), false);
  assert.equal(d.isOfficial('javascript:alert(1)'), false);
});

test('digest keeps only official items and ends each with the fixed line', () => {
  const r = d.buildDigest([
    { title: 'VAO recruitment', url: 'https://tnpsc.gov.in/a', draft: { summary: 'Posts for graduates', vacancies: '100' } },
    { title: 'Copy', url: 'https://freejobalert.com/a' },
  ], { date: new Date('2026-12-26T00:00:00Z') });
  assert.equal(r.items.length, 1); assert.equal(r.dropped.length, 1);
  assert.equal(r.items[0].lastDate, 'Check the official notice');
  assert.ok(r.text.includes('Official link: https://tnpsc.gov.in/a'));
  assert.ok(r.text.trim().endsWith('Apply only on the official website.'));
  assert.ok(!/freejobalert/.test(r.text));
});

test('empty day still carries the fixed line', () => {
  assert.ok(d.buildDigest([]).text.includes('No new official notices today.'));
});
