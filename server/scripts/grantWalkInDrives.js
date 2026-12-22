// One-time grant: gives the new "Walk-in Drives and Job Fairs" permission (walk_in_drives) to every team recruiter
// who exists today, so nobody loses the access they already had. Only people invited AFTER this start without it.
//
//   node scripts/grantWalkInDrives.js            -> DRY RUN: prints how many people would change
//   node scripts/grantWalkInDrives.js --apply    -> writes it
//
// Run by hand on the live server straight after the deploy that adds the permission. Safe to run twice.
const KEY = 'walk_in_drives';

// Team-managed recruiters who do not have the key yet.
const filter = () => ({ isTeamManaged: true, teamPermissions: { $ne: KEY } });

module.exports = { KEY, filter };

if (require.main === module) {
  require('dotenv').config({ path: __dirname + '/../.env' });
  const mongoose = require('mongoose');
  const User = require('../models/User');
  const apply = process.argv.includes('--apply');
  (async () => {
    try {
      if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
      await mongoose.connect(process.env.MONGODB_URI);
      const n = await User.countDocuments(filter());
      console.log(`${n} team recruiter(s) ${apply ? 'will get' : 'would get'} ${KEY}.`);
      if (apply && n) {
        const r = await User.updateMany(filter(), { $addToSet: { teamPermissions: KEY } });
        console.log(`Updated ${r.modifiedCount}.`);
      } else if (!apply) console.log('Dry run only. Add --apply to write.');
    } catch (e) { console.error('Failed:', e.message); process.exitCode = 1; }
    finally { await mongoose.disconnect().catch(() => {}); }
  })();
}
