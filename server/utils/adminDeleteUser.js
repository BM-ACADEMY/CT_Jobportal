// Admin > Users > Delete: removes everything that belongs to the person, so signing up again with the same
// email starts with an empty account (before, only the User row was removed, and the old company was
// linked back by email on the next sign-up).
//
// Deleted: their profile data, applications, saved jobs, test results, notifications, messages they sent,
// reviews, tickets, feedback, reports, registrations, device and alert records; the jobs they posted (and the
// applications and interviews on those jobs); their company if nobody else works in it; their college (with
// its students and campus drives) if they are its TPO.
// Kept, anonymised (no name, email or phone left on the account row): payments and receipts, which are tax
// records, and admin request history. A company that other team members still use is kept but its email
// link is cleared, so it can never be attached to a new sign-up.
const fs = require('fs');
const path = require('path');
const { buildAnonymisePatch } = require('./accountDeletion');

const model = (name, deps) => (deps.models && deps.models[name]) || require(`../models/${name}`);

// Runs one delete and counts it; a failure in one collection must not stop the rest.
const drop = async (counts, name, deps, filter) => {
  try {
    const r = await model(name, deps).deleteMany(filter);
    counts[name] = (counts[name] || 0) + (r?.deletedCount || 0);
  } catch (err) {
    console.error(`[Admin delete user] ${name}:`, err.message);
  }
};

// Best effort: files this person uploaded, only inside the uploads folder.
const removeFiles = (user) => {
  const uploadsRoot = path.resolve(__dirname, '../uploads');
  const files = [user.profile?.resumeUrl, user.avatar, user.coverPic, ...(user.profile?.documents || []).map((d) => d?.url || d?.fileUrl)].filter(Boolean);
  for (const f of files) {
    try {
      const rel = String(f).replace(/^https?:\/\/[^/]+/, '').replace(/^\/?uploads\//, '');
      const abs = path.resolve(uploadsRoot, rel);
      if (abs.startsWith(uploadsRoot + path.sep) && fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch (e) { /* a missing file must not stop the deletion */ }
  }
};

const deleteJobs = async (counts, deps, jobFilter) => {
  const jobIds = (await model('Job', deps).find(jobFilter).select('_id').lean()).map((j) => j._id);
  if (!jobIds.length) return;
  await drop(counts, 'Application', deps, { job: { $in: jobIds } });
  await drop(counts, 'Interview', deps, { job: { $in: jobIds } });
  await drop(counts, 'JobReport', deps, { job: { $in: jobIds } });
  await drop(counts, 'Job', deps, { _id: { $in: jobIds } });
};

// user: the User document (lean is fine). Returns { counts, keptCompanies } for the admin message and the log.
const purgeUserData = async (user, deps = {}) => {
  const id = user._id;
  const email = String(user.email || '').toLowerCase();
  const counts = {};
  const keptCompanies = [];

  // 1. Organisation data: their company (unless others still use it) and their college.
  const Company = model('Company', deps);
  const User = model('User', deps);
  const companyIds = new Set();
  if (user.company) companyIds.add(String(user.company));
  if (email) (await Company.find({ admin_email: email }).select('_id').lean()).forEach((c) => companyIds.add(String(c._id)));
  for (const cid of companyIds) {
    const others = await User.countDocuments({ _id: { $ne: id }, company: cid, isDeleted: { $ne: true } });
    if (others > 0) {
      await Company.updateOne({ _id: cid, admin_email: email }, { $set: { admin_email: '' } }).catch(() => {});
      keptCompanies.push(cid);
      continue;
    }
    await deleteJobs(counts, deps, { company: cid });
    await drop(counts, 'Company', deps, { _id: cid });
  }
  await deleteJobs(counts, deps, { recruiter: id }); // jobs they posted for a company that is kept

  const colleges = (await model('College', deps).find({ tpoUser: id }).select('_id').lean()).map((c) => c._id);
  if (colleges.length) {
    await drop(counts, 'CollegeStudent', deps, { college: { $in: colleges } });
    await drop(counts, 'CampusDrive', deps, { college: { $in: colleges } });
    await drop(counts, 'College', deps, { _id: { $in: colleges } });
  }
  await model('College', deps).updateMany({ 'teamMembers.user': id }, { $pull: { teamMembers: { user: id } } }).catch(() => {});

  // 2. Their own records.
  await drop(counts, 'Application', deps, { applicant: id });
  await drop(counts, 'Interview', deps, { $or: [{ candidate: id }, { recruiter: id }] });
  await drop(counts, 'CollegeStudent', deps, { user: id });
  await drop(counts, 'SkillTestResult', deps, { user: id });
  await drop(counts, 'Notification', deps, { recipient: id });
  await drop(counts, 'EmailLog', deps, { user: id });
  await drop(counts, 'Message', deps, { sender: id });
  await drop(counts, 'Review', deps, { user: id });
  await drop(counts, 'Ticket', deps, { user: id });
  await drop(counts, 'Feedback', deps, { user: id });
  await drop(counts, 'JobReport', deps, { reporter: id });
  await drop(counts, 'ProfileView', deps, { $or: [{ viewed: id }, { viewer: id }] });
  await drop(counts, 'DriveRegistration', deps, { user: id });
  await drop(counts, 'FairInterest', deps, { user: id });
  await drop(counts, 'RecommendationEvent', deps, { $or: [{ user: id }, { candidate: id }] });
  await drop(counts, 'PushSubscription', deps, { user: id });
  await drop(counts, 'PushDailyCounter', deps, { user: id });
  await drop(counts, 'WhatsAppAlertLog', deps, { user: id });
  await drop(counts, 'OtpEvent', deps, { user: id });
  // Needs action: if they were staff, their auto-assign rules go and their items go back to "No owner".
  await drop(counts, 'AdminRoutingRule', deps, { ownerId: String(id) });
  await drop(counts, 'AdminAssignment', deps, { ownerId: String(id) });

  // 3. The account row: no personal data, a unique unusable email (so the real email is free to sign up
  // again, empty), no company, college or saved jobs. Payments still point at this row.
  if (!deps.skipFiles) removeFiles(user);
  const patch = buildAnonymisePatch(id);
  patch.$set.savedJobs = [];
  patch.$unset = { ...patch.$unset, company: 1, companyProfile: 1, collegeProfile: 1, pendingCompanyInvite: 1 };
  await User.updateOne({ _id: id }, patch);

  return { counts, keptCompanies };
};

module.exports = { purgeUserData };
