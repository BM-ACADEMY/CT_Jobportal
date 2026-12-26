const test = require('node:test');
const assert = require('node:assert/strict');
const { planAutoAssign, planReminders, escalationBody, digestBody, paymentAlertBody } = require('../utils/adminFollowUp');

const item = (kind, id, level, owner = null, ageHours = 10) => ({ kind, id, level, owner, ageHours, label: kind, title: `${kind} ${id}` });

test('auto-assign gives unowned items to the person set for that type, and leaves the rest', () => {
  const out = planAutoAssign(
    [item('college', 'c1', 'ok'), item('college', 'c2', 'ok', { id: 'u9', name: 'Meena' }), item('ticket', 't1', 'ok')],
    [{ kind: 'college', ownerId: 'u1', ownerName: 'Priya' }]
  );
  assert.deepEqual(out, [{ kind: 'college', id: 'c1', ownerId: 'u1', ownerName: 'Priya' }]);
});

test('V2-02: request kind rule first, then the general rule, and only to people who may own it', () => {
  const req = (id, sub) => ({ ...item('request', id, 'ok'), sub });
  const owners = new Map([
    ['adm', { admin: true }],
    ['cou', { admin: false, permissions: ['requests_view'] }]
  ]);
  const out = planAutoAssign(
    [req('r1', 'counselling'), req('r2', 'company_proof'), req('r3', 'help_request'), item('college', 'c1', 'ok')],
    [
      { kind: 'request:counselling', ownerId: 'cou', ownerName: 'Meena' },
      { kind: 'request', ownerId: 'cou', ownerName: 'Meena' },
      { kind: 'request:help_request', ownerId: 'adm', ownerName: 'Kamar' },
      { kind: 'college', ownerId: 'gone', ownerName: 'Old staff' }
    ],
    owners
  );
  assert.deepEqual(out.map((a) => [a.id, a.ownerName]), [['r1', 'Meena'], ['r3', 'Kamar']],
    'company proof is not given to the counsellor; removed staff get nothing');
});

test('late items remind their owner once; overdue items go to the super admin once', () => {
  const items = [
    item('college', 'c1', 'late', { id: 'u1', name: 'P' }, 30),
    item('ticket', 't1', 'overdue', { id: 'u1', name: 'P' }, 60),
    item('message', 'm1', 'overdue', null, 70),
    item('review', 'r1', 'ok', { id: 'u1', name: 'P' })
  ];
  const first = planReminders(items, new Set());
  assert.deepEqual(first.ownerReminders.map((r) => r.key), ['late:college:c1', 'late:ticket:t1']);
  assert.deepEqual(first.escalations.map((r) => r.key), ['overdue:ticket:t1', 'overdue:message:m1']);
  const sent = new Set([...first.ownerReminders, ...first.escalations].map((r) => r.key));
  const again = planReminders(items, sent);
  assert.equal(again.ownerReminders.length + again.escalations.length, 0);
});

test('email bodies escape text and read clearly', () => {
  const html = escalationBody([{ ...item('message', 'm1', 'overdue', null, 52), title: '<b>x</b>' }]);
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'));
  assert.ok(html.includes('2d 4h'));
  const digest = digestBody({ summary: { total: 0, overdue: 0, late: 0, unassigned: 0 }, items: [], failedPayments: 1, newUsers: 3, revenue: 1200 });
  assert.ok(digest.includes('Nothing is waiting.') && digest.includes('1</strong> failed payment'));
  const withBudget = digestBody({ summary: { total: 1, overdue: 0, late: 0, unassigned: 1 }, items: [], budget: { pct: 85, spent: 29750, cap: 35000, alert: true } });
  assert.ok(withBudget.includes('85%') && withBudget.includes('Over 80%'));
  assert.ok(paymentAlertBody([{ amount: 588.82, email: 'a@x.com', createdAt: '2026-11-07T07:00:00Z' }]).includes('588.82'));
});

// ---- V2-03: owner notices ----
test('V2-03: the owner is told once at 48 hours, and the notices name the item and open its own page', () => {
  const F = require('../utils/adminFollowUp');
  const item = { kind: 'ticket', id: 't1', level: 'overdue', ageHours: 50, label: 'Support ticket', title: 'payment checkout', link: '/admin/tickets', owner: { id: 'u1', name: 'Priya' } };
  const plan = F.planReminders([item], new Set());
  assert.equal(plan.ownerOverdue.length, 1);
  assert.equal(plan.ownerOverdue[0].key, 'overdueowner:ticket:t1');
  assert.equal(plan.escalations.length, 1, 'the admins are still told');
  assert.equal(F.planReminders([item], new Set(['overdueowner:ticket:t1'])).ownerOverdue.length, 0, 'only once');
  assert.equal(F.planReminders([{ ...item, owner: null }], new Set()).ownerOverdue.length, 0, 'no owner, no owner notice');
  assert.equal(F.assignedText(item).message, 'New for you: Support ticket: payment checkout');
  assert.equal(F.overdueOwnerText(item).message, 'Overdue: payment checkout. The admin has been told.');
  assert.equal(F.assignedKey('ticket', 't1', 'u1'), 'assigned:ticket:t1:u1');
});

test('V2-03: reminders and assigned notices link to the item page, not the admin-only inbox', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../cron/adminFollowUp.js'), 'utf8');
  assert.match(src, /type: 'admin_reminder', link: item\.link \|\| LINK/);
  assert.match(src, /type: 'admin_assigned', link: item\.link \|\| LINK, email: false/);
});
