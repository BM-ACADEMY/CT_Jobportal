const mongoose = require('mongoose');

// One row per WhatsApp (or email-fallback) login code. Rows delete themselves shortly after they expire.
const phoneOtpSchema = new mongoose.Schema({
  phone: { type: String, required: true, index: true },   // digits with country code, e.g. 919876543210
  hash: { type: String, required: true },                 // sha256 of the code, never the code itself
  channel: { type: String, enum: ['whatsapp', 'email'], default: 'whatsapp' },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now, index: true },
});
phoneOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

module.exports = mongoose.models.PhoneOtp || mongoose.model('PhoneOtp', phoneOtpSchema);
