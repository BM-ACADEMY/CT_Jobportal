// One test lead to Afra OS, to confirm the lead format (Velaivaaipu agents 4). Uses the same logLead as every agent.
// Reads AFRA_OS_URL and AFRA_OS_KEY from the server .env; never prints the key.
//
//   node scripts/sendAfraOsTestLead.js          -> dry run: shows the body that would be sent
//   node scripts/sendAfraOsTestLead.js --send   -> sends it; then check Afra OS shows brand, source and status
//
// Test data only: example.com address and a 9000000000 test number. Mark or delete the lead in Afra OS afterwards.
const TEST_LEAD = {
  source: 'website',
  status: 'new',
  name: 'Test Lead (Velaivaaipu)',
  email: 'test.lead@example.com',
  phone: '9000000000',
  note: 'Test lead from Velaivaaipu to check the format. Please ignore.',
  externalId: `test:velaivaaipu:${new Date().toISOString().slice(0, 10)}`,
};

module.exports = { TEST_LEAD };

if (require.main === module) {
  require('dotenv').config({ path: `${__dirname}/../.env` });
  const lead = require('../utils/afraOsLead');
  console.log('Body:', JSON.stringify(lead.buildBody(TEST_LEAD), null, 2));
  if (!lead.enabled()) { console.log('AFRA_OS_URL or AFRA_OS_KEY is not set, so nothing can be sent.'); process.exit(1); }
  console.log(`Afra OS address: ${new URL(process.env.AFRA_OS_URL).origin}/… (key set, not shown)`);
  if (!process.argv.includes('--send')) { console.log('Dry run only. Add --send to send this one test lead.'); process.exit(0); }
  lead.logLead(TEST_LEAD).then((r) => {
    console.log('Result:', JSON.stringify(r));
    if (!r.ok) process.exitCode = 1;
  });
}
