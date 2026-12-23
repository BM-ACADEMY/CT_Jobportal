const Ticket = require('../models/Ticket');
const User = require('../models/User');
const path = require('path');
const fs = require('fs');
const { notifyUser, notifyRoles } = require('../utils/inAppNotifications');

// @desc  Raise a new ticket
// @route POST /api/tickets
const createTicket = async (req, res) => {
  try {
    const {
      userRole, accountIdentity, category, diagnostics,
      severity, diagnosticsConsent
    } = req.body;

    let errorLogFile;
    if (req.file) {
      errorLogFile = req.file.filename;
    }

    const diagData = {
      ...(diagnostics || {}),
      ...(errorLogFile ? { errorLogFile } : {})
    };

    const ticket = await Ticket.create({
      user: req.user.id,
      userRole,
      accountIdentity,
      category,
      diagnostics: diagData,
      severity,
      diagnosticsConsent: diagnosticsConsent === true || diagnosticsConsent === 'true'
    });

    require('../utils/afraOsHooks').forUser(req.user.id, { source: 'support-ticket', note: `${category || 'support'} ticket` });
    notifyRoles({
      io: req.io,
      roles: ['admin', 'subadmin'],
      title: 'New support ticket',
      message: `${accountIdentity || 'A user'} raised a ${severity || 'normal'} priority ${category || 'support'} ticket.`,
      type: 'ticket_created',
      link: '/admin/tickets',
      metadata: { ticketId: ticket._id, severity, category }
    }).catch(err => console.error('Ticket notification failed:', err.message));

    // Acknowledge straight away so the person knows it arrived (alert plus mail).
    notifyUser({
      io: req.io, recipientId: req.user.id,
      title: 'We received your support ticket',
      message: `Your ticket #${String(ticket._id).slice(-6).toUpperCase()} is with our team. We reply within 24 hours.`,
      type: 'ticket_received', link: '/tickets/my', metadata: { ticketId: ticket._id }
    }).catch(err => console.error('Ticket acknowledgement failed:', err.message));

    res.status(201).json(ticket);
  } catch (err) {
    console.error('Create Ticket Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};

// @desc  Get current user's tickets
// @route GET /api/tickets/my
const getMyTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(tickets);
  } catch (err) {
    console.error('Get My Tickets Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};

// @desc  Get all tickets (Admin only)
// @route GET /api/tickets/admin/all
const getAllTickets = async (req, res) => {
  try {
    const { status, category, severity, search, page = 1, limit = 20 } = req.query;
    const query = {};

    if (status && status !== 'all') query.status = status;
    if (category && category !== 'all') query.category = category;
    if (severity && severity !== 'all') query.severity = severity;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingUsers = await User.find({ $or: [{ name: regex }, { email: regex }] }).select('_id');
      query.$or = [
        { user: { $in: matchingUsers.map(u => u._id) } },
        { accountIdentity: regex },
        { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: search, options: 'i' } } }
      ];
    }

    const [tickets, total, openCount, inProgressCount, criticalCount] = await Promise.all([
      Ticket.find(query)
        .populate('user', 'name email display_id')
        .sort({ createdAt: -1 })
        .skip((parseInt(page) - 1) * parseInt(limit))
        .limit(parseInt(limit)),
      Ticket.countDocuments(query),
      Ticket.countDocuments({ ...query, status: 'open' }),
      Ticket.countDocuments({ ...query, status: 'in_progress' }),
      Ticket.countDocuments({ ...query, severity: 'critical' })
    ]);

    res.json({
      tickets, total, page: parseInt(page), pages: Math.max(Math.ceil(total / parseInt(limit)), 1),
      stats: { total, open: openCount, inProgress: inProgressCount, critical: criticalCount }
    });
  } catch (err) {
    console.error('Get All Tickets Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};

// @desc  Update ticket status + conclusion (Admin only)
// @route PATCH /api/tickets/admin/:id
const updateTicket = async (req, res) => {
  try {
    const { status, conclusion } = req.body;
    const update = {};

    if (status) {
      // Conclusion is mandatory for resolved/closed
      if (['resolved', 'closed'].includes(status)) {
        if (!conclusion || conclusion.trim().length < 10) {
          return res.status(400).json({ msg: 'A conclusion message (min 10 characters) is required when resolving or closing a ticket.' });
        }
      }
      update.status = status;
      if (status === 'resolved' || status === 'closed') update.resolvedAt = new Date();
    }

    if (conclusion !== undefined) update.conclusion = conclusion;

    const ticket = await Ticket.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('user', 'name email display_id');

    if (!ticket) return res.status(404).json({ msg: 'Ticket not found' });

    // A ticket whose user account was deleted still saves; there is just nobody to notify.
    if (ticket.user?._id) notifyUser({
      io: req.io,
      recipientId: ticket.user._id,
      title: 'Support ticket updated',
      message: `Your support ticket is now ${ticket.status.replaceAll('_', ' ')}.${ticket.conclusion ? ` ${ticket.conclusion}` : ''}`,
      type: 'ticket_status',
      link: '/tickets/my',
      metadata: { ticketId: ticket._id, status: ticket.status }
    }).catch(err => console.error('Ticket status notification failed:', err.message));
    res.json(ticket);
  } catch (err) {
    console.error('Update Ticket Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};

// @desc  Get single ticket (user owns it OR admin)
// @route GET /api/tickets/:id
const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id).populate('user', 'name email display_id');
    if (!ticket) return res.status(404).json({ msg: 'Ticket not found' });

    // Only owner or admin can view
    if (
      ticket.user?._id?.toString() !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ msg: 'Access denied' });
    }

    res.json(ticket);
  } catch (err) {
    console.error('Get Ticket By ID Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};
// @desc  Get support contact (admin id) for messaging
// @route GET /api/tickets/:id/support-contact
const getSupportContact = async (req, res) => {
  try {
    const Admin = require('../models/Admin');
    const admin = await Admin.findOne();
    if (!admin) return res.status(404).json({ msg: 'Support not available at the moment.' });
    
    // We just return the first admin found to handle the support chat
    res.json({ adminId: admin._id });
  } catch (err) {
    console.error('Get Support Contact Error:', err.message);
    res.status(500).json({ msg: 'Server Error' });
  }
};

// @desc  AI drafts a reply for the admin to read, edit and send. It sends and saves nothing.
// @route POST /api/tickets/admin/:id/draft-reply
const draftReply = async (req, res) => {
  try {
    const { buildMessages, cleanDraft } = require('../utils/ticketDraft');
    const { resolveProvider, chatCompletion } = require('../utils/aiHelper');
    const { monthlyCap, capReached } = require('../utils/advisorMetrics');
    const { usedThisMonth } = require('../utils/advisorService');
    const TicketDraftUse = require('../models/TicketDraftUse');
    const ticket = await Ticket.findById(req.params.id).lean();
    if (!ticket) return res.status(404).json({ msg: 'Ticket not found' });
    const used = await usedThisMonth({ AdvisorReport: require('../models/AdvisorReport'), TicketDraftUse });
    if (capReached(used, monthlyCap())) return res.status(429).json({ code: 'AI_CAP', msg: 'The monthly AI limit is reached. Please write this reply yourself.' });
    const provider = resolveProvider('ASSISTANT');
    if (provider.error) return res.status(503).json({ code: 'AI_OFF', msg: 'AI drafts are not switched on. Please write this reply yourself.' });
    const out = await chatCompletion({ provider, messages: buildMessages(ticket), maxTokens: 300 });
    const draft = cleanDraft(out.text);
    if (!draft) return res.status(502).json({ msg: 'The AI gave no usable reply. Please write it yourself.' });
    await TicketDraftUse.create({ ticket: ticket._id, by: req.user.id });
    res.json({ draft });
  } catch (err) {
    console.error('Ticket draft error:', err.message);
    res.status(502).json({ msg: 'Could not get a draft right now. Please write it yourself.' });
  }
};

module.exports = { draftReply, createTicket, getMyTickets, getAllTickets, updateTicket, getTicketById, getSupportContact };
