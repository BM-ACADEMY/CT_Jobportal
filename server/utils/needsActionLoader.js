const College = require('../models/College');
const Ticket = require('../models/Ticket');
const ContactMessage = require('../models/ContactMessage');
const Review = require('../models/Review');
const AdminRequest = require('../models/AdminRequest');
const Job = require('../models/Job');
const Feedback = require('../models/Feedback');
const WalkInDrive = require('../models/WalkInDrive');
const WhatsAppMessage = require('../models/WhatsAppMessage');
const AdvisorIdea = require('../models/AdvisorIdea');
const AdminAssignment = require('../models/AdminAssignment');
const FairOrganiser = require('../models/FairOrganiser');
const { buildNeedsAction } = require('./needsAction');

const PER_SOURCE = 100;
const load = (query) => query.sort({ createdAt: 1 }).limit(PER_SOURCE).lean().catch(() => []);

// Everything waiting for an admin, as one list (see utils/needsAction.js). Used by the admin page and the follow-up jobs.
const loadNeedsAction = async (now = new Date()) => {
  const groups = {
    colleges: await load(College.find({ verificationStatus: 'pending', isTest: { $ne: true } }).select('name code collegeEmail collegePhone createdAt')),
    tickets: await load(Ticket.find({ status: { $in: ['open', 'in_progress'] } }).select('category accountIdentity createdAt')),
    messages: await load(ContactMessage.find({ status: 'new' }).select('name email subject createdAt')),
    reviews: await load(Review.find({ status: 'pending' }).select('rating comment createdAt')),
    requests: await load(AdminRequest.find({ status: 'pending' }).select('type bookingName bookingEmail createdAt')),
    feedback: await load(Feedback.find({ status: 'new' }).select('rating text role createdAt')),
    drives: await load(WalkInDrive.find({ status: 'pending_approval' }).select('title organiserName plan createdAt')),
    ideas: (await load(AdvisorIdea.find({ status: 'accepted' }).select('title numbers createdAt decidedAt'))).map((i) => ({ ...i, createdAt: i.decidedAt || i.createdAt })),
    // One row per person with unanswered messages (the oldest waiting message sets the age).
    whatsapp: await WhatsAppMessage.aggregate([
      { $match: { direction: 'in', status: 'new' } },
      { $sort: { receivedAt: 1 } },
      { $group: { _id: '$phone', body: { $last: '$body' }, name: { $first: '$name' }, phone: { $first: '$phone' }, createdAt: { $first: '$receivedAt' } } },
      { $limit: PER_SOURCE }
    ]).catch(() => []),
    jobs: await load(Job.find({ 'scamFlags.0': { $exists: true }, scamReviewed: { $ne: true }, status: { $ne: 'closed' } }).select('title scamFlags createdAt')),
    organisers: require('../utils/organiserTasks').organiserRows(
      await FairOrganiser.find({ stage: { $nin: ['lost', 'renew'] } }).select('name stage owner nextAction nextActionDate lastContactAt fair createdAt updatedAt')
        .populate('fair', 'date endDate outcome.reportSentAt').limit(PER_SOURCE).lean().catch(() => []), now),
    access: (await load(require('../models/AdminAccessRequest').find({ status: 'pending' }).select('adminName pageKey createdAt')))
      .map((r) => ({ ...r, pageLabel: require('../config/adminPages').labelOf(r.pageKey) }))
  };
  const assignments = await AdminAssignment.find({}).lean();
  return buildNeedsAction(groups, assignments, now);
};

module.exports = { loadNeedsAction };
