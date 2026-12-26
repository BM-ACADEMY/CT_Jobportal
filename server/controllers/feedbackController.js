const Feedback = require('../models/Feedback');
const User = require('../models/User');
const { summarise } = require('../utils/paymentFeedback');

const HEX = /^[0-9a-fA-F]{24}$/;
const STATUSES = ['new', 'read', 'replied', 'closed'];

// @route POST /api/feedback   Body: { rating 1-5, text?, page? }   Signed-in users
const submitFeedback = async (req, res) => {
  try {
    const rating = Number(req.body?.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ msg: 'Please choose a rating from 1 to 5' });
    const text = String(req.body?.text || '').trim().slice(0, 500);
    const page = String(req.body?.page || '').trim().slice(0, 200);
    const created = await Feedback.create({ user: req.user.id, role: String(req.user.role || ''), page, rating, text });
    // V2-04 T2: a 1 or 2 star note rings the bell now (the person set for Feedback in Needs action, else the admins).
    if (rating <= 2) {
      try {
        const A = require('../utils/feedbackAlert');
        const rule = await require('../models/AdminRoutingRule').findOne({ kind: 'feedback' }).lean();
        const n = { title: A.lowRatingText({ rating, role: req.user.role, page }).title, message: A.lowRatingText({ rating, role: req.user.role, page }).message, type: 'admin_feedback_alert', link: '/admin/feedback' };
        const { notifyUser, notifyRoles } = require('../utils/inAppNotifications');
        if (rule && rule.ownerId) await notifyUser({ recipientId: rule.ownerId, ...n, email: false });
        else await notifyRoles({ roles: ['admin'], ...n, email: false });
      } catch (e) { console.error('Low rating alert failed:', e.message); }
    }
    res.status(201).json({ msg: 'Thank you for your feedback' });
  } catch (err) {
    console.error('Feedback error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route GET /api/feedback/admin?status=new   Super admin only
const listFeedback = async (req, res) => {
  try {
    const filter = STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    if (req.query.source === 'payment') filter.source = 'payment';
    const rows = await Feedback.find(filter).sort({ createdAt: -1 }).limit(200).populate('user', 'name email').lean();
    const [counts, avg] = await Promise.all([
      Feedback.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Feedback.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' }, total: { $sum: 1 } } }])
    ]);
    const payRows = await Feedback.find({ source: 'payment' }).select('rating met item').lean();
    res.json({
      paymentSummary: summarise(payRows),
      feedback: rows.map((f) => ({ source: f.source, met: f.met, item: f.item, _id: f._id, rating: f.rating, text: f.text, page: f.page, role: f.role, status: f.status, reply: f.reply || '', repliedAt: f.repliedAt || null, createdAt: f.createdAt, name: f.user?.name || '', email: f.user?.email || '' })),
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
      average: avg[0] ? Math.round(avg[0].avg * 10) / 10 : null,
      total: avg[0]?.total || 0
    });
  } catch (err) {
    console.error('List feedback error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route PATCH /api/feedback/admin/:id   Body: { status }
const setFeedbackStatus = async (req, res) => {
  try {
    if (!HEX.test(String(req.params.id))) return res.status(400).json({ msg: 'Invalid feedback id' });
    if (!STATUSES.includes(req.body?.status)) return res.status(400).json({ msg: 'Invalid status' });
    const doc = await Feedback.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { new: true }).select('status');
    if (!doc) return res.status(404).json({ msg: 'Feedback not found' });
    res.json({ msg: 'Updated', status: doc.status });
  } catch (err) {
    console.error('Feedback status error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

// @route POST /api/feedback/admin/:id/reply   Body: { text }   Admin only
// Emails the person who wrote the feedback, keeps the answer, and sets the status to replied (it then leaves Needs action).
const replyToFeedback = async (req, res) => {
  try {
    if (!HEX.test(String(req.params.id))) return res.status(400).json({ msg: 'Invalid feedback id' });
    const text = String(req.body?.text || '').replace(/\r/g, '').trim().slice(0, 1000);
    if (text.length < 3) return res.status(400).json({ msg: 'Write your reply first' });
    const f = await Feedback.findById(req.params.id).populate('user', 'name email');
    if (!f) return res.status(404).json({ msg: 'Feedback not found' });
    if (!f.user?.email) return res.status(400).json({ msg: 'This person has no email address to reply to' });
    const { emailWrapper } = require('../utils/emailTemplates');
    const { replyHtml } = require('../utils/feedbackAlert');
    const ok = await require('../utils/sendEmail')({ email: f.user.email, subject: '[Velaivaaipu] Thank you for your feedback', html: emailWrapper('Thank you for your feedback', replyHtml({ name: f.user.name, original: f.text, reply: text })) });
    if (ok === false) return res.status(502).json({ msg: 'The email could not be sent right now. Please try again in a little while.' });
    f.reply = text; f.repliedAt = new Date(); f.status = 'replied'; await f.save();
    res.json({ msg: 'Reply sent', status: f.status, reply: f.reply, repliedAt: f.repliedAt });
  } catch (err) {
    console.error('Feedback reply error:', err.message);
    res.status(500).json({ msg: 'Server error' });
  }
};

module.exports = { replyToFeedback, submitFeedback, listFeedback, setFeedbackStatus };
