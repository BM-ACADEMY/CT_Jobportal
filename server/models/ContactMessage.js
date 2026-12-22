const mongoose = require('mongoose');

const contactMessageSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  subject: {
    type: String,
    trim: true,
    default: 'No Subject'
  },
  message: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['new', 'read', 'resolved'],
    default: 'new'
  },
  // Autopilot: a draft reply for Kamar to approve, and the demo slot once the college picks one.
  replyDraft: { subject: String, body: String, slots: [String], needsKamar: Boolean, draftedAt: Date, sentAt: Date },
  demo: { slot: String, owner: String, status: { type: String, enum: ['offered', 'booked', 'done'], default: undefined } }
}, { timestamps: true });

module.exports = mongoose.model('ContactMessage', contactMessageSchema);
