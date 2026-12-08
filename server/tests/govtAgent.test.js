const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyTitle, extractDraft, mergeAi } = require('../utils/govtAgent');
const { runGovtAgent } = require('../cron/govtAgent');
const NOW = new Date('2026-12-05T00:00:00Z');

test('titles: results, schedules, logins and old lists are noise; openings are recruitment', () => {
  assert.equal(classifyTitle('MAIN EXAM RESULT', NOW), 'result');
  assert.equal(classifyTitle('Deputy Manager (Law) - LIST OF CANDIDATES PROVISIONALLY SELECTED', NOW), 'result');
  assert.equal(classifyTitle('REGIONAL HEAD (RH) – INTERVIEW SCHEDULE', NOW), 'schedule');
  assert.equal(classifyTitle('DOWNLOAD INTERVIEW CALL LETTER', NOW), 'schedule');
  assert.equal(classifyTitle('ePost Office Login (opens in a new tab)', NOW), 'login');
  assert.equal(classifyTitle('RECRUITMENT OF ADMINISTRATIVE POSITIONS 2022 - Dated: 21.09.2022', NOW), 'old');
  assert.equal(classifyTitle('Recruitment for Project Associate - I', NOW), 'recruitment');
  assert.equal(classifyTitle('APPLY ONLINE (20.11.2026 TO 10.12.2026)', NOW), 'recruitment');
  assert.equal(classifyTitle('Something else entirely', NOW), 'other');
});

test('draft: takes last date, vacancies and qualification only when they are clearly there', () => {
  const d = extractDraft('Applications are invited for 12 posts of Junior Research Fellow. Educational qualification: M.Sc in Marine Biology with NET. Last date for receipt of applications: 20.12.2026.', 'JRF');
  assert.equal(d.lastDate, '2026-12-20');
  assert.equal(d.vacancies, 12);
  assert.match(d.qualification, /M\.Sc in Marine Biology/);
  assert.match(d.summary, /12 posts.*Last date: 2026-12-20/);
  const none = extractDraft('Welcome to our department.', 'X');
  assert.deepEqual([none.lastDate, none.vacancies, none.summary], ['', 0, '']);
});

test('draft: a bad AI answer keeps the plain summary; a good one adds a sentence', () => {
  const d = { summary: '12 posts' };
  assert.deepEqual(mergeAi(d, 'nonsense'), d);
  assert.equal(mergeAi(d, '{"summary":"12 posts for JRF."}').aiSummary, '12 posts for JRF.');
});

test('cron: off unless GOVT_AGENT_ENABLED=true', async () => {
  assert.deepEqual(await runGovtAgent({ env: {} }), { skipped: true });
});
