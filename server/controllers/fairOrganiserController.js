// Admin: job fair organiser pipeline.
//   GET   /api/admin/fair-organisers        → { organisers, summary }
//   POST  /api/admin/fair-organisers
//   PATCH /api/admin/fair-organisers/:id    (a stage change is written to the history)
const mongoose = require('mongoose');
const FairOrganiser = require('../models/FairOrganiser');
const fp = require('../utils/fairPipeline');

const fail = (res, e) => { console.error('Fair organisers:', e.message); res.status(500).json({ msg: 'Server error' }); };

const list = async (req, res) => {
  try {
    const organisers = await FairOrganiser.find({}).sort({ nextActionDate: 1, updatedAt: -1 }).limit(500).lean();
    const now = new Date();
    res.json({
      organisers: organisers.map((o) => ({ ...o, overdue: fp.isOverdue(o, now) })),
      summary: fp.summarise(organisers, now),
      stages: fp.STAGES,
    });
  } catch (e) { fail(res, e); }
};

const create = async (req, res) => {
  try {
    const c = fp.cleanInput(req.body, { creating: true });
    if (c.error) return res.status(400).json({ msg: c.error });
    const stage = c.data.stage || 'lead';
    if (stage === 'lost' && !c.data.lostReason) return res.status(400).json({ msg: 'Write why this organiser was lost, so we can learn from it.' });
    const o = await FairOrganiser.create({ ...c.data, stage, createdBy: req.user.id, history: [{ stage, by: String(req.user.id) }] });
    res.status(201).json(o);
  } catch (e) { fail(res, e); }
};

const update = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ msg: 'Invalid id' });
    const o = await FairOrganiser.findById(req.params.id);
    if (!o) return res.status(404).json({ msg: 'Organiser not found' });
    const c = fp.cleanInput(req.body);
    if (c.error) return res.status(400).json({ msg: c.error });
    // Lost needs a reason: the one being sent now, or one already saved.
    if (c.data.stage === 'lost' && !c.data.lostReason && !o.lostReason) return res.status(400).json({ msg: 'Write why this organiser was lost, so we can learn from it.' });
    const moved = c.data.stage && c.data.stage !== o.stage;
    Object.assign(o, c.data);
    if (moved) o.history.push({ stage: c.data.stage, by: String(req.user.id) });
    await o.save();
    res.json(o);
  } catch (e) { fail(res, e); }
};

module.exports = { list, create, update };
