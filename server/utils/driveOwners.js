// Who counts toward one company's free walk-in drive allowance.
// A team recruiter's drives count with everyone else in the same company; a recruiter with no company counts alone.
const HEX = /^[0-9a-fA-F]{24}$/;

const organiserIdsFor = async (userId, UserModel) => {
  const me = await UserModel.findById(userId).select('company').lean();
  if (!me || !me.company) return [String(userId)];
  const mates = await UserModel.find({ company: me.company }).select('_id').lean();
  const ids = new Set(mates.map((m) => String(m._id)).filter((id) => HEX.test(id)));
  ids.add(String(userId));
  return [...ids];
};

module.exports = { organiserIdsFor };
