// Morning brief for the Super Admin: one short message with the numbers of the last 24 hours and what needs a look.
// Pure helper (no database): the cron gathers the counts, this builds the subject, the in-app text and the mail body.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// d = { newSeekers, newCompanies, companiesNoJob, newJobs, applications, revenue, failedPayments,
//       govtFailing: [{ name, error }], waiting, overdue, unassigned, oldest: [{ title, ageDays }] }
const buildBrief = (d = {}) => {
  const lines = [];
  lines.push(`New in the last 24 hours: <strong>${plural(d.newSeekers || 0, 'job seeker', 'job seekers')}</strong>, <strong>${plural(d.newCompanies || 0, 'company', 'companies')}</strong>, <strong>${plural(d.newJobs || 0, 'job', 'jobs')}</strong>, <strong>${plural(d.applications || 0, 'application', 'applications')}</strong>.`);
  lines.push(`Money: <strong>${inr(d.revenue)}</strong> received, <strong>${plural(d.failedPayments || 0, 'failed payment', 'failed payments')}</strong>.`);
  lines.push(`Waiting for you: <strong>${d.waiting || 0}</strong> items, <strong>${d.overdue || 0}</strong> overdue, <strong>${d.unassigned || 0}</strong> with no owner.`);
  const flags = [];
  if (d.companiesNoJob > 0) flags.push(`${plural(d.companiesNoJob, 'company has', 'companies have')} signed up in the last 7 days and not posted a job yet.`);
  if (d.failedPayments > 0) flags.push('A failed payment is a sale you can still save: reply with a retry link.');
  if ((d.govtFailing || []).length) flags.push(`${plural(d.govtFailing.length, 'government page', 'government pages')} failed the last check: ${d.govtFailing.slice(0, 5).map((g) => esc(g.name)).join(', ')}${d.govtFailing.length > 5 ? ' and more' : ''}.`);
  if (d.overdue > 0) flags.push('Overdue items are in Admin > Needs action.');
  const oldest = (d.oldest || []).slice(0, 5);
  const html = `<p>${lines.join('</p><p>')}</p>
    ${flags.length ? `<p><strong>Look at:</strong></p><ul style="padding-left:18px;margin:8px 0">${flags.map((f) => `<li>${f}</li>`).join('')}</ul>` : '<p>Nothing looks odd today.</p>'}
    ${oldest.length ? `<p>Oldest waiting:</p><ul style="padding-left:18px;margin:8px 0">${oldest.map((o) => `<li>${esc(o.title)} (${o.ageDays} day${o.ageDays === 1 ? '' : 's'})</li>`).join('')}</ul>` : ''}`;
  const subject = `Velaivaaipu morning: ${d.newSeekers || 0} seekers, ${d.newCompanies || 0} companies, ${inr(d.revenue)}${flags.length ? `, ${flags.length} to look at` : ''}`;
  const message = `${d.newSeekers || 0} job seekers, ${d.newCompanies || 0} companies, ${d.newJobs || 0} jobs, ${d.applications || 0} applications, ${inr(d.revenue)} received.`;
  return { subject, message, html };
};

module.exports = { buildBrief, inr };
