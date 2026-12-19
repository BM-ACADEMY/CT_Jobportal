const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const load = () => import(pathToFileURL(path.join(__dirname, '../../client/src/utils/jobFilterLink.js')).href);

const allowed = { types: ['Full-time', 'Part-time'], salaryCount: 6, expCount: 6, modes: ['On-site', 'Remote'], postedDays: [0, 1, 7], schedules: ['evening'] };

test('filters go into the link and come back the same', async () => {
  const { encodeFilters, decodeFilters } = await load();
  const f = { types: ['Part-time'], salary: 2, experience: 1, modes: ['Remote'], postedDays: 7, noExperience: true, walkIn: true, schedules: ['evening'] };
  const link = encodeFilters(new URLSearchParams('q=sales&loc=Pondy'), f);
  assert.equal(link.get('q'), 'sales');
  assert.equal(link.get('loc'), 'Pondy');
  const back = decodeFilters(new URLSearchParams(link.toString()), allowed);
  assert.deepEqual({ ...back }, { types: ['Part-time'], salary: 2, experience: 1, modes: ['Remote'], postedDays: 7, noExperience: true, walkIn: true, schedules: ['evening'] });
});

test('empty filters leave a clean link, and old filter parameters are replaced', async () => {
  const { encodeFilters } = await load();
  const link = encodeFilters(new URLSearchParams('type=Full-time&pay=3&q=x'), { types: [], salary: 0, experience: 0, modes: [], postedDays: 0, noExperience: false, walkIn: false, schedules: [] });
  assert.equal(link.toString(), 'q=x');
});

test('anything not allowed in a shared link is dropped', async () => {
  const { decodeFilters } = await load();
  const back = decodeFilters(new URLSearchParams('type=Hacker,Full-time&pay=99&exp=-1&mode=Moon&posted=5&sched=night'), allowed);
  assert.deepEqual(back.types, ['Full-time']);
  assert.equal(back.salary, 0);
  assert.equal(back.experience, 0);
  assert.deepEqual(back.modes, []);
  assert.equal(back.postedDays, 0);
  assert.deepEqual(back.schedules, []);
});
