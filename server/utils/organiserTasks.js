// Turns the organiser pipeline into Needs-action rows. One row per organiser, the most urgent reason only.
// Pure (no database). Reasons, most urgent first:
//   1. the next-action date has passed          -> "Follow up: <next action>"
//   2. fair is over and the report is not sent  -> "Send the post-fair report"
//   3. being worked but no next step is set     -> "Set the next step"
//   4. first contact or interested, silent 7+ days -> "No contact for N days"
// Lost and renew organisers never appear. No prices, no guessed numbers.
const { isOverdue } = require('./fairPipeline');

const DAY = 86400000;
const WORKING = new Set(['lead', 'first_contact', 'interested', 'package_agreed', 'fair_created', 'pre_fair', 'fair_day', 'after_fair']);
const SILENT_DAYS = 7;
const text = (v, max = 120) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

const taskFor = (o, now = new Date()) => {
  if (!o || !WORKING.has(o.stage)) return null;
  if (isOverdue(o, now)) return { title: `Follow up: ${text(o.nextAction, 80) || 'next step is due'}`, since: new Date(o.nextActionDate) };
  const fairEnd = o.fair?.endDate || o.fair?.date;
  if (o.stage === 'after_fair' && o.fair && fairEnd && new Date(fairEnd) < now && !o.fair.outcome?.reportSentAt) {
    return { title: 'Send the post-fair report', since: new Date(fairEnd) };
  }
  if (!o.nextActionDate && !text(o.nextAction)) return { title: 'Set the next step', since: new Date(o.updatedAt || o.createdAt || now) };
  if ((o.stage === 'first_contact' || o.stage === 'interested') && o.lastContactAt) {
    const days = Math.floor((now - new Date(o.lastContactAt)) / DAY);
    if (days >= SILENT_DAYS) return { title: `No contact for ${days} days`, since: new Date(new Date(o.lastContactAt).getTime() + SILENT_DAYS * DAY) };
  }
  return null;
};

// Rows in the shape buildNeedsAction expects (_id, title fields, createdAt = when it became due).
const organiserRows = (list = [], now = new Date()) => list.flatMap((o) => {
  const t = taskFor(o, now);
  return t ? [{ _id: o._id, taskTitle: t.title, name: o.name, owner: o.owner, createdAt: t.since }] : [];
});

module.exports = { taskFor, organiserRows };
