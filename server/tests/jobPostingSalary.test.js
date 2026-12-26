const test = require('node:test');
const assert = require('node:assert/strict');
const { jobSalary } = require('../utils/seoPages');

// Google for Jobs: the salary keeps its own unit, and a mistyped amount is never sent (Velaivaaipu, 24 Dec 2026).
test('salary keeps its unit (year, month, day, hour); unknown means year', () => {
  assert.equal(jobSalary({ salary: { min: 340000, max: 380000, unit: 'year' } }).value.unitText, 'YEAR');
  assert.equal(jobSalary({ salary: { min: 15000, max: 20000, unit: 'month' } }).value.unitText, 'MONTH');
  assert.equal(jobSalary({ salary: { min: 700, unit: 'day' } }).value.unitText, 'DAY');
  assert.equal(jobSalary({ salary: { min: 300000 } }).value.unitText, 'YEAR');
  const s = jobSalary({ salary: { min: 15000, max: 20000, unit: 'month', currency: 'INR' } });
  assert.deepEqual(s, { '@type': 'MonetaryAmount', currency: 'INR', value: { '@type': 'QuantitativeValue', minValue: 15000, maxValue: 20000, unitText: 'MONTH' } });
});

test('an impossible or hidden salary is left out', () => {
  assert.equal(jobSalary({ salary: { min: 5000000000, max: 10000000000, unit: 'year' } }), null);   // the live Madurai job: Rs 500 crore
  assert.equal(jobSalary({ salary: { min: 6000000, unit: 'month' } }), null);                       // Rs 60 lakh a month
  assert.equal(jobSalary({ salary: { min: 50000, max: 20000, unit: 'month' } }), null);              // max below min
  assert.equal(jobSalary({ salary: { min: 0, max: 0 } }), null);
  assert.equal(jobSalary({ salary: { min: 300000, isRangeHidden: true } }), null);
  assert.equal(jobSalary({}), null);
});

test('the three JobPosting builders use the same rule', () => {
  const fs = require('fs'); const path = require('path');
  for (const f of ['../../client/api/job.js', '../../client/src/pages/JobDetails.jsx', '../utils/seoPages.js']) {
    const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
    assert.match(src, /baseSalary: jobSalary\(job\)/, f);
    assert.match(src, /SALARY_MAX = \{ year: 50000000, month: 5000000, day: 200000, hour: 30000 \}/, f);
  }
});
