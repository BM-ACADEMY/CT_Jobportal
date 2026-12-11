// Turns the things waiting for an admin (from several collections) into one list, oldest and most overdue first.
// Pure: no database, so it can be tested. Late after 24 hours, overdue after 48 hours.
const HOUR = 3600000;
const LATE_HOURS = 24;
const OVERDUE_HOURS = 48;

const levelFor = (ageHours) => (ageHours >= OVERDUE_HOURS ? 'overdue' : ageHours >= LATE_HOURS ? 'late' : 'ok');
const RANK = { overdue: 2, late: 1, ok: 0 };

const text = (v, max = 120) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

const SOURCES = [
  { key: 'colleges', kind: 'college', label: 'College verification', link: '/admin/colleges', linkFor: (x) => (x._id ? `/admin/colleges/${x._id}` : ''),
    title: (x) => text(`${x.name}${x.code ? ` (${x.code})` : ''}`), detail: (x) => text(x.collegeEmail || x.collegePhone) },
  { key: 'tickets', kind: 'ticket', label: 'Support ticket', link: '/admin/tickets',
    title: (x) => text(String(x.category || 'ticket').replace(/_/g, ' ')), detail: (x) => text(x.accountIdentity) },
  { key: 'messages', kind: 'message', label: 'Contact message', link: '/admin/messages',
    title: (x) => text(x.subject || 'No subject'), detail: (x) => text(`${x.name || ''} ${x.email || ''}`) },
  { key: 'reviews', kind: 'review', label: 'Review', link: '/admin/reviews',
    title: (x) => text(`${x.rating || ''} star review`), detail: (x) => text(x.comment) },
  { key: 'requests', kind: 'request', label: 'Request', link: '/admin/requests', linkFor: (x) => (x.type === 'company_proof' ? '/admin/companies' : ''), subFor: (x) => x.type,
    title: (x) => text(String(x.type || 'request').replace(/_/g, ' ')), detail: (x) => text(x.bookingName || x.bookingEmail) },
  { key: 'feedback', kind: 'feedback', label: 'Feedback', link: '/admin/feedback',
    title: (x) => text(`${x.rating || ''} star${x.text ? `: ${x.text}` : ''}`), detail: (x) => text(x.role) },
  { key: 'drives', kind: 'drive', label: 'Walk-in drive to approve', link: '/admin/drives',
    title: (x) => text(x.title || 'Untitled drive'), detail: (x) => text(`${x.organiserName || ''} · ${x.plan || 'free'}`) },
  { key: 'ideas', kind: 'idea', label: 'Accepted advisor idea', link: '/admin/advisor',
    title: (x) => text(x.title || 'Idea'), detail: (x) => text(x.numbers) },
  { key: 'whatsapp', kind: 'whatsapp', label: 'WhatsApp message', link: '/admin/whatsapp',
    title: (x) => text(x.body || 'Message'), detail: (x) => text(x.name || x.phone) },
  { key: 'jobs', kind: 'job', label: 'Possible scam job', link: '/admin/jobs',
    title: (x) => text(x.title || 'Untitled job'), detail: (x) => text((x.scamFlags || []).join(', ').replace(/_/g, ' ')) },
  // V2-01: job fairs sent in by companies, and new government notices waiting to be posted. Admins only.
  { key: 'fairs', kind: 'fair', label: 'Job fair to approve', link: '/admin/job-fairs',
    title: (x) => text(x.title || 'Untitled fair'), detail: (x) => text(x.organiserName) },
  { key: 'govt', kind: 'govt', label: 'Government notice', link: '/admin/govt-jobs',
    title: (x) => text(x.title || 'Notice'), detail: () => 'Post as a job or ignore' },
  // V2-22: a second admin asks for access to a page; the Owner answers in Admin > Admins.
  { key: 'access', kind: 'access', label: 'Admin access request', link: '/admin/admins',
    title: (x) => text(`${x.adminName || 'Second admin'}: ${x.pageLabel || x.pageKey}`), detail: () => 'Approve View only, Edit or Full, or decline' }
];

const buildNeedsAction = (groups = {}, assignments = [], now = new Date()) => {
  const owners = new Map((assignments || []).map((a) => [`${a.kind}:${String(a.refId)}`, a]));
  const items = [];
  SOURCES.forEach((src) => {
    (groups[src.key] || []).forEach((row) => {
      const created = new Date(row.createdAt || now).getTime();
      const ageHours = Math.max(0, Math.floor((now.getTime() - created) / HOUR));
      const owner = owners.get(`${src.kind}:${String(row._id)}`);
      items.push({
        kind: src.kind, sub: (src.subFor && src.subFor(row)) || '', id: String(row._id), label: src.label, link: (src.linkFor && src.linkFor(row)) || src.link,
        title: src.title(row), detail: src.detail(row),
        createdAt: new Date(created).toISOString(), ageHours, level: levelFor(ageHours),
        owner: owner ? { id: owner.ownerId, name: owner.ownerName } : null
      });
    });
  });
  items.sort((a, b) => RANK[b.level] - RANK[a.level] || b.ageHours - a.ageHours);
  const summary = {
    total: items.length,
    overdue: items.filter((i) => i.level === 'overdue').length,
    late: items.filter((i) => i.level === 'late').length,
    unassigned: items.filter((i) => !i.owner).length
  };
  return { items, summary };
};

module.exports = { buildNeedsAction, levelFor, LATE_HOURS, OVERDUE_HOURS };
