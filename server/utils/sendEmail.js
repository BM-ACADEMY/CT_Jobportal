const nodemailer = require('nodemailer');

// Certificate checking is ON. SMTP_TLS_INSECURE=true is an emergency switch for a relay whose certificate
// cannot be verified; do not leave it set in production.
// A slow or restarting mail server must fail fast. Without these limits a signup or Resend request waits for
// minutes, people tap Resend again, and the server piles up requests. Override with SMTP_*_TIMEOUT_MS if needed.
const buildTimeouts = (env = process.env) => ({
  connectionTimeout: Number(env.SMTP_CONNECT_TIMEOUT_MS) || 8000,
  greetingTimeout: Number(env.SMTP_GREETING_TIMEOUT_MS) || 8000,
  socketTimeout: Number(env.SMTP_SOCKET_TIMEOUT_MS) || 15000,
});

const buildTransportConfig = (env = process.env) => {
  const isGmail = (env.EMAIL_HOST || "").includes('gmail.com');
  if (isGmail) {
    return {
      service: 'gmail',
      logger: true,
      debug: true,
      auth: { user: env.USER_EMAIL, pass: env.USER_PASS },
      ...buildTimeouts(env),
    };
  }
  return {
    host: env.EMAIL_HOST || "smtp.hostinger.com",
    secure: env.EMAIL_PORT == 465,
    port: Number(env.EMAIL_PORT) || 465,
    auth: { user: env.USER_EMAIL, pass: env.USER_PASS },
    tls: { rejectUnauthorized: env.SMTP_TLS_INSECURE !== 'true' },
    ...buildTimeouts(env),
  };
};

// Retry only when the mail never left (could not connect). After the server has accepted the message a retry could
// send it twice, so socket timeouts and rejections are not retried.
const isConnectionFailure = (err) => {
  if (!err) return false;
  if (['ECONNECTION', 'ECONNREFUSED', 'ENOTFOUND', 'EDNS'].includes(err.code)) return true;
  return err.code === 'ETIMEDOUT' && err.command === 'CONN';
};

const transporter = nodemailer.createTransport(buildTransportConfig());

// Backup sender. If the main mail service refuses or cannot be reached, the same mail goes out once through the backup
// (for example Hostinger). It is off unless BACKUP_EMAIL_HOST and BACKUP_USER_EMAIL are set. BACKUP_EMAIL_PORT, BACKUP_USER_PASS
// and BACKUP_MAIL_FROM work like their main counterparts. It cannot help when the main service accepts a mail and then holds it
// (for example Brevo with no credits left), because from our side that looks like a success.
const buildBackupConfig = (env = process.env) => {
  if (!env.BACKUP_EMAIL_HOST || !env.BACKUP_USER_EMAIL) return null;
  return buildTransportConfig({
    ...env,
    EMAIL_HOST: env.BACKUP_EMAIL_HOST,
    EMAIL_PORT: env.BACKUP_EMAIL_PORT,
    USER_EMAIL: env.BACKUP_USER_EMAIL,
    USER_PASS: env.BACKUP_USER_PASS,
  });
};
let backupTransporter = null;
const getBackup = () => {
  const cfg = buildBackupConfig();
  if (!cfg) return null;
  if (!backupTransporter) backupTransporter = nodemailer.createTransport(cfg);
  return backupTransporter;
};

// ---- Separate sending mailboxes per kind of mail ----
// Each Hostinger mailbox can send about 100 mails a day, so the load is split:
//   kind 'code'    -> sign-up, login, reset and admin codes (CODE_USER_EMAIL, e.g. verify@velaivaaipu.in)
//   kind 'updates' -> every other automatic mail: welcome, follow-ups, notifications, receipts, reports
//                     (UPDATES_USER_EMAIL, e.g. updates@velaivaaipu.in). This is the default kind.
// hello@ (the main EMAIL_*/USER_* login) stays the public address in Reply-To. If the code mailbox refuses (for
// example its daily limit is used up), a code goes out once through the main login so people can still sign in.
// Follow-ups do not spill over into the main login, so they cannot use up its room for codes and human replies.
// A kind whose mailbox is not set uses the main login exactly as before, so nothing changes until the env is set.
const CHANNEL_PREFIX = { code: 'CODE', updates: 'UPDATES' };
const kindOf = (options = {}) => (options.kind === 'code' ? 'code' : 'updates');

const buildChannelConfig = (kind, env = process.env) => {
  const p = CHANNEL_PREFIX[kind];
  if (!p || !env[`${p}_USER_EMAIL`] || !env[`${p}_USER_PASS`]) return null;
  return buildTransportConfig({
    ...env,
    EMAIL_HOST: env[`${p}_EMAIL_HOST`] || 'smtp.hostinger.com',
    EMAIL_PORT: env[`${p}_EMAIL_PORT`] || '465',
    USER_EMAIL: env[`${p}_USER_EMAIL`],
    USER_PASS: env[`${p}_USER_PASS`],
  });
};
const channelTransporters = {};
const getChannel = (kind) => {
  const cfg = buildChannelConfig(kind);
  if (!cfg) return null;
  if (!channelTransporters[kind]) channelTransporters[kind] = nodemailer.createTransport(cfg);
  return { transporter: channelTransporters[kind], mailbox: cfg.auth.user };
};

// '"Name" <a@b.c>' or 'a@b.c' -> { name, address }
const parseAddress = (value) => {
  const s = String(value || '').trim();
  const m = s.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
  return m ? { name: m[1].trim(), address: m[2].trim() } : { name: '', address: s };
};
const formatAddress = (name, address) => (name ? `"${name.replace(/"/g, '')}" <${address}>` : address);

// Mail providers only accept a From that matches the mailbox that logs in, and Gmail trusts a mail more when
// DKIM, SPF and From all name the same domain. So a mailbox always sends as itself, keeps the display name the
// caller chose, and points replies to hello@ (MAIL_REPLY_TO) or to the address the caller wanted to send as.
const senderFor = (mailbox, options = {}, env = process.env) => {
  const wanted = parseAddress(options.from || env.MAIL_FROM || '"Velaivaaipu" <hello@velaivaaipu.in>');
  const from = formatAddress(wanted.name || 'Velaivaaipu', mailbox);
  let replyTo = options.replyTo || env.MAIL_REPLY_TO || '';
  if (!replyTo && wanted.address && wanted.address.toLowerCase() !== String(mailbox).toLowerCase()) replyTo = wanted.address;
  return { from, replyTo };
};

// A plain-text copy next to the HTML. Mail with HTML only scores worse with spam filters.
const htmlToText = (html) => String(html || '')
  .replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, '')
  .replace(/<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (m, href, label) => {
    const text = label.replace(/<[^>]+>/g, '').trim();
    return text && text !== href ? `${text} (${href})` : href;
  })
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/(p|div|h[1-6]|tr|li|table|ul|ol)>/gi, '\n')
  .replace(/<li[^>]*>/gi, '- ')
  .replace(/<\/t[dh]>/gi, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, ' ')
  .replace(/ *\n */g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const sendEmail = async (options) => {
  // Students who joined with only a WhatsApp number get a placeholder <phone>@<college>.portal address; never mail it
  // (bounces hurt sender reputation).
  if (/\.portal\s*$/i.test(String(options.email || ''))) return false;
  const kind = kindOf(options);
  const base = {
    to: options.email,
    subject: options.subject,
    html: options.html,
    text: options.text || htmlToText(options.html),
  };
  if (options.headers) base.headers = options.headers;

  // The order to try: the kind's own mailbox, then (codes only, or when no own mailbox is set) the main login,
  // then the backup login if one is set.
  const senders = [];
  const channel = getChannel(kind);
  if (channel) {
    senders.push({ label: `${kind} mailbox`, transporter: channel.transporter, ...senderFor(channel.mailbox, options) });
  }
  if (!channel || kind === 'code') {
    senders.push({
      label: 'main',
      transporter,
      // MAIL_FROM lets the visible sender (e.g. hello@velaivaaipu.in) differ from the SMTP login, which is
      // required by relay services such as Amazon SES or Brevo whose login is not an email address.
      from: options.from || process.env.MAIL_FROM || `"Velaivaaipu" <${process.env.USER_EMAIL}>`,
      replyTo: options.replyTo || process.env.MAIL_REPLY_TO || '',
    });
  }
  const backup = getBackup();
  if (backup) {
    senders.push({
      label: 'backup',
      transporter: backup,
      from: options.from || process.env.BACKUP_MAIL_FROM || `"Velaivaaipu" <${process.env.BACKUP_USER_EMAIL}>`,
      replyTo: options.replyTo || process.env.MAIL_REPLY_TO || '',
    });
  }

  let lastError;
  for (let i = 0; i < senders.length; i += 1) {
    const s = senders[i];
    const mail = { ...base, from: s.from };
    if (s.replyTo) mail.replyTo = s.replyTo;
    try {
      let info;
      try {
        info = await s.transporter.sendMail(mail);
      } catch (first) {
        // Retry once only when the mail never left and there is nothing else to try.
        if (!isConnectionFailure(first) || i < senders.length - 1) throw first;
        console.error('Mail connection failed (%s), trying once more', first.code);
        info = await s.transporter.sendMail(mail);
      }
      console.log(i === 0 ? 'Email sent (%s): %s' : 'Email sent through %s: %s', s.label, info.messageId);
      return true;
    } catch (error) {
      lastError = error;
      if (i < senders.length - 1) console.error('Mail through %s failed (%s), trying %s', s.label, error.code || error.message, senders[i + 1].label);
    }
  }
  const error = lastError || {};
  console.error('\n\n=== [SMTP ERROR] FAILED TO SEND EMAIL ===');
  console.error(`Attempted to send to: ${options.email} (${kind})`);
  console.error('Error Code:', error.code);
  console.error('SMTP Response:', error.response);
  console.error('Error Details:', error.message);
  console.error('=========================================\n\n');
  return false;
};

module.exports = sendEmail;
module.exports.buildTransportConfig = buildTransportConfig;
module.exports.buildBackupConfig = buildBackupConfig;
module.exports.isConnectionFailure = isConnectionFailure;
module.exports.buildChannelConfig = buildChannelConfig;
module.exports.senderFor = senderFor;
module.exports.htmlToText = htmlToText;
module.exports.kindOf = kindOf;
