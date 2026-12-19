const mongoose = require('mongoose');

const collegePlacementReportSchema = new mongoose.Schema({
  college: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'College',
    required: true
  },
  frequency: {
    type: String,
    enum: ['monthly', 'weekly'],
    required: true
  },
  periodLabel: {
    type: String,
    required: true
  },
  reportUrl: {
    type: String,
    required: true
  },
  reportFormat: { type: String, enum: ['standard', 'naac', 'both'], default: 'standard' },
  naacReportUrl: { type: String, default: '' }, // the NAAC-format .xlsx, when the college chose NAAC or both
  stats: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  sentToPrincipal: {
    type: Boolean,
    default: false
  },
  sentAt: { type: Date, default: null }
}, { timestamps: true });

collegePlacementReportSchema.index({ college: 1, createdAt: -1 });

module.exports = mongoose.model('CollegePlacementReport', collegePlacementReportSchema);
