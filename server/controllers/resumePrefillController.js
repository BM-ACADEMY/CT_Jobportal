// POST /api/user/resume-prefill  (signed in)  PDF upload or pasted text -> suggestions for the profile. Nothing is saved here.
const User = require('../models/User');
const rp = require('../utils/resumePrefill');

const resumePrefill = async (req, res) => {
  try {
    let raw = '';
    if (req.file) {
      if (req.file.buffer?.slice(0, 5).toString('latin1') !== '%PDF-') return res.status(400).json({ msg: 'Please upload a PDF, or paste your resume text.' });
      try { raw = (await require('pdf-parse')(req.file.buffer)).text; }
      catch { return res.status(400).json({ msg: 'Could not read that PDF. Please paste your resume text instead.' }); }
    } else raw = typeof req.body?.text === 'string' ? req.body.text : '';
    const text = rp.cleanText(raw);
    if (!text) return res.status(400).json({ msg: 'We could not find enough text. Please use your full resume.' });

    const { GoogleGenerativeAI } = require('../utils/aiHelper');
    const model = new GoogleGenerativeAI(process.env.OPENROUTER_API_KEY).getGenerativeModel({ model: 'gemini-2.5-flash', generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } });
    const out = await model.generateContent(rp.buildPrompt(text));
    const suggestion = rp.normalise(rp.parseModelJson(out.response.text()));

    const user = await User.findById(req.user.id).select('profile.headline profile.location profile.preferredRole profile.experienceLevel profile.skills profile.qualification profile.experience').lean();
    res.set('Cache-Control', 'no-store');
    res.json({ suggestions: rp.onlyNew(user?.profile || {}, suggestion) });
  } catch (err) {
    console.error('Resume prefill failed:', err.message); // never log the resume
    res.status(502).json({ msg: 'The resume could not be read this time. Please try again in a minute.' });
  }
};

module.exports = { resumePrefill };
