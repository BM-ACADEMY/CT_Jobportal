// How a job report is shown to an admin: the reason in plain words, the note, the date, the reporter's first name only.
const LABELS = {
  asks_for_money: 'Asks for money',
  fake_company: 'Fake company',
  wrong_details: 'Wrong details',
  inappropriate: 'Vulgar, abusive or adult content',
  other: 'Other',
};

const firstName = (name) => String(name || '').trim().split(/\s+/)[0].slice(0, 30) || 'A job seeker';

const shapeReports = (rows = []) => rows.map((r) => ({
  id: String(r._id),
  reason: r.reason,
  reasonLabel: LABELS[r.reason] || 'Other',
  note: String(r.note || ''),
  reporter: firstName(r.reporter?.name),
  createdAt: r.createdAt,
}));

module.exports = { LABELS, shapeReports };
