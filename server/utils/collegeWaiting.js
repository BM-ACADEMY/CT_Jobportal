// Students turned away because their college is full. We keep a count so the college can add a pack,
// and the admin can see which colleges are blocked. Never throws: joining must not fail because of this note.
// Nobody is messaged: the placement officer sees the count on the college dashboard.
const FULL_MESSAGE = (collegeName) =>
  `${collegeName || 'Your college'} has no free student places right now. You are on the waiting list, and your placement officer can see that you are waiting. You can still use Velaivaaipu as a job seeker while you wait, and try again after your college adds places.`;

const recordWaiting = async (Waiting, { college, user, drive = null }) => {
  try {
    if (!college || !user) return false;
    // The filter's college and user are written on insert; $inc makes tries 1 for a new row.
    await Waiting.findOneAndUpdate(
      { college, user },
      { $inc: { tries: 1 }, $set: { lastTriedAt: new Date(), drive } },
      { upsert: true },
    );
    return true;
  } catch (err) {
    console.error('Waiting list note failed:', err.message);
    return false;
  }
};

// Once the student is in the college, they are no longer waiting. Never throws.
const clearWaiting = async (Waiting, { college, user }) => {
  try {
    if (!college || !user) return false;
    await Waiting.deleteOne({ college, user });
    return true;
  } catch (err) {
    console.error('Waiting list clear failed:', err.message);
    return false;
  }
};

module.exports = { FULL_MESSAGE, recordWaiting, clearWaiting };
