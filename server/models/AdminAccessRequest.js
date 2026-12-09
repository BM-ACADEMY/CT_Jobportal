// V2-22: a Limited admin's request for access to one admin page, and the Owner's answer.
// Also the log of every access change: an Owner setting a level directly is saved as status 'set'.
const mongoose = require('mongoose');

const adminAccessRequestSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
  adminName: { type: String, default: '' },
  pageKey: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'declined', 'set'], default: 'pending', index: true },
  level: { type: String, enum: ['view', 'edit', 'full', 'none', ''], default: '' }, // the level given (approved / set)
  decidedBy: { type: String, default: '' },    // admin_id of the Owner who answered
  decidedByName: { type: String, default: '' },
  decidedAt: { type: Date },
}, { timestamps: true });

adminAccessRequestSchema.index({ adminId: 1, pageKey: 1, status: 1 });

module.exports = mongoose.model('AdminAccessRequest', adminAccessRequestSchema);
