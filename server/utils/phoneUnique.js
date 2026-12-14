// One mobile number = one account. A number can be stored in two places: the profile phone typed at
// sign-up (any format) and whatsappPhone (digits with 91 in front). This builds one filter that finds
// the number whichever way it was saved. Only VERIFIED accounts count, so an abandoned sign-up never blocks anyone.
const { clean } = require('./phoneRule');

const digitsOf = (raw) => (clean(raw) || '').replace(/\D/g, '');

// "9 8 7 6 ..." with optional spaces or dashes between digits, so "+91 98765-43210" still matches.
const loose = (digits) => digits.split('').join('[\\s-]?');

const phoneFilter = (raw) => {
  const d = digitsOf(raw);
  if (!d) return null;
  const indian = d.length === 12 && d.startsWith('91');
  const pattern = indian
    ? `^(\\+?[\\s-]?91|0)?[\\s-]?${loose(d.slice(2))}$`
    : `^\\+?[\\s-]?${loose(d)}$`;
  return {
    isVerified: true,
    $or: [{ 'profile.phone': { $regex: pattern } }, { whatsappPhone: d }],
  };
};

// Returns the verified account that already has this number, or null.
const findPhoneOwner = async (User, raw, excludeId) => {
  const filter = phoneFilter(raw);
  if (!filter) return null;
  if (excludeId) filter._id = { $ne: excludeId };
  return User.findOne(filter);
};

module.exports = { digitsOf, phoneFilter, findPhoneOwner };
