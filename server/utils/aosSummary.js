// A read-only summary of the fair organiser pipeline for Afra AI OS. Counts only: no names, phones or emails.
// Off unless AOS_SUMMARY_KEY is set on the server. The key is compared in constant time.
const crypto = require('crypto');
const { STAGES, summarise } = require('./fairPipeline');

const keyOk = (given, expected) => {
  if (!expected || typeof given !== 'string' || !given) return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
};

const buildSummary = (organisers = [], now = new Date()) => {
  const s = summarise(organisers, now);
  return {
    generatedAt: now.toISOString(),
    total: s.total,
    overdue: s.overdue,
    stages: STAGES.map((st) => ({ key: st.key, label: st.label, count: s.counts[st.key] || 0 })),
  };
};

module.exports = { keyOk, buildSummary };
