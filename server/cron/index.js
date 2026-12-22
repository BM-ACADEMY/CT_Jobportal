const cron = require('node-cron');
const sendUpcomingInterviewReminders = require('./interviewReminders');
const { runScheduledPlacementReports } = require('./reportScheduler');
const expireJobs = require('./expireJobs');
const runCourseFollowUps = require('./courseFollowUps');
const runLifecycleMails = require('./lifecycleMails');
const runRecruiterNudge = require('./recruiterNudge');
const runDriveReminders = require('./driveReminders');
const { runGovtWatch } = require('./govtWatch');
const { runGovtAgent } = require('./govtAgent');
const { runActivationAgent } = require('./activationAgent');
const { runJobReview, runEnquiryDrafts, runDailyReport } = require('./autopilot');
const { runDailyPostDraft } = require('./dailyPost');
const { runSalesAgent } = require('./salesAgent');
const { runOutreach } = require('./outreach');
const { runSubscriberAgent } = require('./subscriberAgent');
const { runWhatsAppJobAlerts } = require('./whatsappJobAlerts');
const runWeeklyAdvisor = require('./advisorWeekly');
const runSpikeAlerts = require('./spikeAlerts');
const { runFreeCollegeSummaries } = require('./freeCollegeSummary');
const { runMorningBrief } = require('./morningBrief');
const { guard } = require('../utils/agentGuard');
const { runAutoAssignAndReminders, runDailyDigest, runPaymentAlerts, runCollegeRoleReminders, runCollegeLimitNudges } = require('./adminFollowUp');
const { isPrincipalReportEnabled, runMonthlyPrincipalReports } = require('../utils/collegeTools');

// Called once after the Mongo connection is established (see server/index.js).
const startCronJobs = () => {
  // Every 15 minutes — reminds candidates/recruiters of interviews starting within the hour.
  cron.schedule('*/15 * * * *', sendUpcomingInterviewReminders);

  // Once a day at 07:00 server time — checks which colleges are due for their weekly/monthly
  // placement report and emails it to the principal.
  cron.schedule('0 7 * * *', runScheduledPlacementReports);

  // Remove expired vacancies from all active-job queries within one hour.
  cron.schedule('0 * * * *', expireJobs);
  expireJobs();

  // Course follow-up to opted-in students who scored below the pass mark (off unless WHATSAPP_FOLLOWUP_ENABLED=true).
  cron.schedule('*/10 * * * *', runCourseFollowUps);

  // Lifecycle mails (profile nudges, job alerts, employer tips, college batch report) once a day at 10:00 India time.
  // Off unless LIFECYCLE_EMAILS_ENABLED=true.
  cron.schedule('0 10 * * *', runLifecycleMails, { timezone: 'Asia/Kolkata' });

  // Admin follow-up (off with ADMIN_FOLLOWUP_ENABLED=false): auto-assign, 24h reminders, 48h escalation, daily summary, failed-payment alert.
  cron.schedule('*/15 * * * *', runAutoAssignAndReminders);
  cron.schedule('0 9 * * *', runDailyDigest, { timezone: 'Asia/Kolkata' });
  cron.schedule('*/30 * * * *', runPaymentAlerts);
  cron.schedule('0 10 * * *', runCollegeRoleReminders, { timezone: 'Asia/Kolkata' });
  cron.schedule('30 10 * * *', runCollegeLimitNudges, { timezone: 'Asia/Kolkata' });
  // Free colleges: one short summary a month (off with FREE_COLLEGE_SUMMARY=off).
  cron.schedule('45 10 * * *', () => runFreeCollegeSummaries(), { timezone: 'Asia/Kolkata' });

  // Walk-in drive reminders: day before (18:00) and morning of (07:00) India time. Off unless DRIVE_REMINDERS_ENABLED=true.
  cron.schedule('0 18 * * *', () => runDriveReminders('day_before'), { timezone: 'Asia/Kolkata' });
  cron.schedule('0 7 * * *', () => runDriveReminders('morning'), { timezone: 'Asia/Kolkata' });

  // First scan shortly after the server starts (skips pages scanned in the last 20 hours), so a new deploy does not wait for 8:00.
  setTimeout(() => runGovtWatch({ staleHours: 20 }).catch((e) => console.error('Govt watch (start) failed:', e.message)), 2 * 60 * 1000);

  // WhatsApp job alerts (opted-in people only), Tuesday and Friday 11:00 India time. Off unless WHATSAPP_JOB_ALERTS_ENABLED=true and the Meta template is approved.
  cron.schedule('0 11 * * 2,5', () => runWhatsAppJobAlerts().catch((e) => console.error('WhatsApp alerts failed:', e.message)), { timezone: 'Asia/Kolkata' });

  // Morning brief to the Super Admin, 09:15 India time. Off unless MORNING_BRIEF_ENABLED=true.
  cron.schedule('15 9 * * *', () => guard('morning_brief', () => runMorningBrief()), { timezone: 'Asia/Kolkata' });

  // Government jobs watcher: once a day at 08:00 India time (off with GOVT_WATCH_ENABLED=false; does nothing until a source page is added).
  cron.schedule('0 8 * * *', () => runGovtWatch().catch((e) => console.error('Govt watch failed:', e.message)), { timezone: 'Asia/Kolkata' });
  // Government jobs agent: sorts new notices and prepares draft jobs, 08:20 India time. Off unless GOVT_AGENT_ENABLED=true.
  cron.schedule('20 8 * * *', () => guard('govt', () => runGovtAgent()), { timezone: 'Asia/Kolkata' });
  // Activation agent: private draft first job for companies that never posted, 10:35 India time. Off unless ACTIVATION_AGENT_ENABLED=true.
  cron.schedule('35 10 * * *', () => guard('activation', () => runActivationAgent()), { timezone: 'Asia/Kolkata' });
  // Sales agent: mails free users who hit a limit (day 0, 3, 7), 11:30 India time. Off unless SALES_AGENT_ENABLED=true.
  cron.schedule('30 11 * * *', () => guard('sales', () => runSalesAgent()), { timezone: 'Asia/Kolkata' });
  cron.schedule('30 12 * * *', () => guard('outreach', () => runOutreach()), { timezone: 'Asia/Kolkata' });
  // Subscriber success agent: nudges paying customers who are not using what they bought, and lists who needs a call. 11:00 India time. Off unless SUBSCRIBER_AGENT_ENABLED=true.
  cron.schedule('0 11 * * *', () => guard('subscriber', () => runSubscriberAgent()), { timezone: 'Asia/Kolkata' });

  // Autopilot: job review and college reply drafts at 07:00, daily report to Kamar at 21:00 India time. Off unless AUTOPILOT_AGENT_ENABLED=true.
  cron.schedule('0 7 * * *', () => guard('autopilot', async () => ({ review: await runJobReview(), drafts: await runEnquiryDrafts() })), { timezone: 'Asia/Kolkata' });
  cron.schedule('0 21 * * *', () => guard('autopilot', () => runDailyReport()), { timezone: 'Asia/Kolkata' });
  // Daily post drafts (Instagram caption, WhatsApp Channel text, government digest), 07:30 India time. Off unless DAILY_POST_AGENT_ENABLED=true.
  cron.schedule('30 7 * * *', () => guard('daily_post', () => runDailyPostDraft()), { timezone: 'Asia/Kolkata' });

  // Spike alerts to the Super Admin (sign-ups, OTP requests, job reports per hour). On unless SPIKE_ALERTS_ENABLED=false.
  cron.schedule('*/10 * * * *', () => runSpikeAlerts());

  // Business advisor weekly note, Monday 08:00 India time. Off unless ADVISOR_ENABLED=true.
  cron.schedule('0 8 * * 1', () => runWeeklyAdvisor(), { timezone: 'Asia/Kolkata' });

  // Monthly principal summary email, 1st of the month 09:00 India time. Registered only when
  // COLLEGE_PRINCIPAL_REPORT_ENABLED=true; never sends to a college without a stored principal email.
  if (isPrincipalReportEnabled()) {
    cron.schedule('0 9 1 * *', () => runMonthlyPrincipalReports().catch(() => {}), { timezone: 'Asia/Kolkata' });
  }

  // Nudge recruiters who leave applicants unread for 3+ days, once a day at 11:00 India time. Off unless RECRUITER_NUDGE_ENABLED=true.
  cron.schedule('0 11 * * *', () => runRecruiterNudge().catch((err) => console.error('[RecruiterNudge]', err.message)), { timezone: 'Asia/Kolkata' });

  console.log('[Cron] Scheduled jobs started: interview reminders (every 15m), placement reports (daily 07:00), job expiry (hourly)');
};

module.exports = { startCronJobs };
