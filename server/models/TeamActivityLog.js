const mongoose = require('mongoose');

const teamActivityLogSchema = new mongoose.Schema({
  // Required for company team activity. Staff views of the CT panels (action starts with ct_) have no company.
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: function () { return !String(this.action || '').startsWith('ct_'); },
    index: true
  },
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  // Denormalized so the activity list never needs a populate to render.
  actorName: {
    type: String,
    required: true
  },
  action: {
    type: String,
    enum: [
      'job_posted', 'application_status_changed', 'message_sent', 'interview_scheduled',
      // CT panels (staff-only views and changes; see utils/ctAccessLog.js)
      'ct_applications_view', 'ct_resume_view', 'ct_requirement_view', 'ct_requirement_change',
      'ct_match_search', 'ct_shortlist_view', 'ct_shortlist_change'
    ],
    required: true
  },
  description: {
    type: String,
    required: true
  },
  entity: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'entityModel'
  },
  entityModel: {
    type: String,
    enum: ['Job', 'Application', 'Message', 'Interview']
  }
}, { timestamps: true });

teamActivityLogSchema.index({ company: 1, createdAt: -1 });

module.exports = mongoose.model('TeamActivityLog', teamActivityLogSchema);
