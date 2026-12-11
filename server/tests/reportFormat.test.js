const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('../utils/reportFormat');
const { reportLinks, reportHtml } = require('../utils/reportEmail');

const base = { frequency: 'monthly', reportUrl: '/uploads/r.pdf', stats: {} };
const wrap = (t, b) => b;

test('format helper: unknown values fall back to standard', () => {
  assert.equal(f.cleanFormat('naac'), 'naac');
  assert.equal(f.cleanFormat('both'), 'both');
  assert.equal(f.cleanFormat('xyz'), 'standard');
  assert.equal(f.cleanFormat(undefined), 'standard');
  assert.deepEqual([f.wantsStandard('standard'), f.wantsNaac('standard')], [true, false]);
  assert.deepEqual([f.wantsStandard('naac'), f.wantsNaac('naac')], [false, true]);
  assert.deepEqual([f.wantsStandard('both'), f.wantsNaac('both')], [true, true]);
});

test('email links follow the chosen format', () => {
  const std = reportLinks({ report: { ...base, reportFormat: 'standard' }, frontendUrl: 'https://x' });
  assert.ok(std.includes('/uploads/r.pdf') && !std.includes('NAAC'));
  const both = reportLinks({ report: { ...base, reportFormat: 'both', naacReportUrl: '/uploads/n.xlsx' }, frontendUrl: 'https://x' });
  assert.ok(both.includes('/uploads/r.pdf') && both.includes('/uploads/n.xlsx'));
  const naac = reportLinks({ report: { ...base, reportFormat: 'naac', naacReportUrl: '/uploads/n.xlsx' }, frontendUrl: 'https://x' });
  assert.ok(!naac.includes('/uploads/r.pdf') && naac.includes('/uploads/n.xlsx'));
});

test('old reports (no format) and a failed NAAC build still give the PDF', () => {
  assert.ok(reportLinks({ report: base, frontendUrl: 'https://x' }).includes('/uploads/r.pdf'));
  const failed = reportLinks({ report: { ...base, reportFormat: 'naac', naacReportUrl: '' }, frontendUrl: 'https://x' });
  assert.ok(failed.includes('/uploads/r.pdf'));
});

test('the "send again" email uses the same links', () => {
  const html = reportHtml({ college: { name: 'C' }, report: { ...base, reportFormat: 'both', naacReportUrl: '/uploads/n.xlsx' }, frontendUrl: 'https://x', emailWrapper: wrap });
  assert.ok(html.includes('/uploads/n.xlsx') && html.includes('/uploads/r.pdf'));
});
