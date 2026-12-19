// Text for the low-rating alert and the reply email (V2-04). Pure, so it is easy to test.
const esc = (v = '') => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const lowRatingText = ({ rating, role, page }) => ({
  title: `${rating}-star feedback`,
  message: `${rating}-star feedback from ${String(role || 'a user').replace(/_/g, ' ')}${page ? ` on ${String(page).slice(0, 80)}` : ''}`,
});

const replyHtml = ({ name, original, reply }) => `
  <p>Hi ${esc(String(name || 'there').split(' ')[0])},</p>
  <p>Thank you for telling us what you think. Our answer:</p>
  <p style="background:#f8fafc;border-left:3px solid #34B678;padding:10px 12px;white-space:pre-wrap;">${esc(reply)}</p>
  ${original ? `<p style="color:#64748b;font-size:12px;">Your note: ${esc(String(original).slice(0, 300))}</p>` : ''}
  <p>You can reply to this email if there is more we can help with.</p>`;

module.exports = { lowRatingText, replyHtml };
