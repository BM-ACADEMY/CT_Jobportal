// Students turned away because their college is full. We keep a count so the college can add a pack,
// and the admin can see which colleges are blocked. Never throws: joining must not fail because of this note.
const FULL_MESSAGE = (collegeName) =>
  `${collegeName || 'Your college'} has no free student places right now. We have told your placement officer, and you are on the waiting list. You can still use Velaivaaipu as a job seeker while you wait, and try again after your college adds places.`;

const recordWaiting = async (Waiting, { college, user, drive = null }) => {
  try {
    if (!college || !user) return false;
    await Waiting.findOneAndUpdate(
      { college, user },
      { $inc: { tries: 1 }, $set: { lastTriedAt: new Date(), drive }, $setOnInsert: { college, user } },
      { upsert: true },
    );
    return true;
  } catch (err) {
    console.error('Waiting list note failed:', err.message);
    return false;
  }
};

module.exports = { FULL_MESSAGE, recordWaiting };
