const mongoose = require('mongoose');

// A student who tried to join a college that had no free places left. One row per student and college,
// so the college and the admin can see how many are waiting. Holds no personal details beyond the user link.
const collegeWaitingSchema = new mongoose.Schema({
  college: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  drive: { type: mongoose.Schema.Types.ObjectId, ref: 'CampusDrive', default: null },
  tries: { type: Number, default: 1 },
  lastTriedAt: { type: Date, default: Date.now },
}, { timestamps: true });
collegeWaitingSchema.index({ college: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('CollegeWaiting', collegeWaitingSchema);
