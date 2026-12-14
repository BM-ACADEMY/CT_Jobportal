// READ-ONLY. Lists accounts that share the same mobile number (or the same email ignoring capitals).
// Run it before the "one number, one account" rule is made strict in the database.
//   node scripts/checkDuplicatePhones.js
// It changes nothing. It prints the groups of accounts (id, email, role, verified, number) so a person can decide
// which account to keep. Share the result with Kamar; do not paste it in public chats (it has people's numbers).
const mongoose = require('mongoose');
require('dotenv').config({ path: __dirname + '/../.env' });
const User = require('../models/User');
const { digitsOf } = require('../utils/phoneUnique');

const group = (users, keyOf) => {
  const map = new Map();
  for (const u of users) {
    const k = keyOf(u);
    if (!k) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(u);
  }
  return [...map.entries()].filter(([, list]) => list.length > 1);
};

const show = (title, groups) => {
  console.log(`\n== ${title}: ${groups.length} group(s) ==`);
  for (const [key, list] of groups) {
    console.log(`\n  ${key}`);
    for (const u of list) console.log(`    ${u._id}  ${u.email}  role=${u.role?.name || '?'}  verified=${!!u.isVerified}  profilePhone=${u.profile?.phone || '-'}  whatsappPhone=${u.whatsappPhone || '-'}`);
  }
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const users = await User.find({}, 'email isVerified role profile.phone whatsappPhone').populate('role', 'name').lean();
  // For a profile phone and a WhatsApp number, compare by digits with country code.
  const phoneKey = (u) => digitsOf(u.profile?.phone) || (u.whatsappPhone ? String(u.whatsappPhone) : '');
  show('Same mobile number', group(users.filter((u) => u.isVerified), phoneKey));
  show('Same email apart from capitals', group(users, (u) => String(u.email || '').trim().toLowerCase()));
  console.log(`\nChecked ${users.length} accounts. Nothing was changed.`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
