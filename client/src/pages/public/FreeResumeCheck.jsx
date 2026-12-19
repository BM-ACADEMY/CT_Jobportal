import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { FileText, Loader2, CheckCircle2, Wrench, Search, ArrowRight, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { trackEvent } from '../../utils/analytics';

const API = import.meta.env.VITE_API_BASE_URL;

const scoreWord = (n) => (n >= 80 ? 'Strong' : n >= 60 ? 'Good start' : n >= 40 ? 'Needs work' : 'Needs a lot of work');

// Home page button "Check my resume free". No login for the first result; sign-up is offered after it.
const FreeResumeCheck = () => {
  const { user } = useAuth();
  const [mode, setMode] = useState('upload'); // upload | paste
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);
  const [open, setOpen] = useState(null); // null while checking, then true/false

  useEffect(() => {
    axios.get(`${API}/public/resume-check/status`).then((r) => setOpen(r.data?.enabled === true)).catch(() => setOpen(true));
  }, []);

  useEffect(() => { trackEvent('resume_check_view', { content_name: 'Free resume check' }); }, []);

  // Keep the result on this device so it can be unlocked right after sign-up (no second AI check).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('resumeCheckResult') || 'null');
      if (saved?.fixes?.length) setResult(saved);
    } catch { /* ignore */ }
  }, []);

  const unlocked = !!user;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'upload' && !file) { setError('Please choose your resume PDF first.'); return; }
    if (mode === 'paste' && text.trim().length < 200) { setError('Please paste your full resume (at least a few lines).'); return; }
    setLoading(true);
    try {
      let res;
      if (mode === 'upload') {
        const body = new FormData();
        body.append('resume', file);
        res = await axios.post(`${API}/public/resume-check`, body);
      } else {
        res = await axios.post(`${API}/public/resume-check`, { text });
      }
      setResult(res.data);
      try { localStorage.setItem('resumeCheckResult', JSON.stringify(res.data)); } catch { /* ignore */ }
      trackEvent('resume_check_done', { content_name: 'Free resume check', value: res.data?.score });
    } catch (err) {
      setError(err.response?.data?.msg || 'The check did not work this time. Please try again in a minute.');
    } finally {
      setLoading(false);
    }
  };

  const again = () => { try { localStorage.removeItem('resumeCheckResult'); } catch { /* ignore */ } setResult(null); setFile(null); setText(''); setError(''); if (fileRef.current) fileRef.current.value = ''; };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 sm:py-12">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#34B678] mb-2">Free, takes about a minute</p>
      <h1 className="text-3xl sm:text-4xl font-bold text-[#10213D] leading-tight">Check your resume</h1>
      <p className="mt-3 text-zinc-600">See your score and your top fix instantly. A free account unlocks the full result. We do not save your resume on our servers.</p>

      {open === false && !result && (
        <p className="mt-6 rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600">The free resume check is not open yet. Please check back soon, or <Link to="/free-assessment" className="font-bold text-emerald-700">take a free skill test</Link> today.</p>
      )}

      {open && !result && (
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="How to add your resume">
            {[['upload', 'Upload PDF', Upload], ['paste', 'Paste text', FileText]].map(([key, label, Icon]) => (
              <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => { setMode(key); setError(''); }}
                className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-bold transition ${mode === key ? 'border-[#34B678] bg-[#f4faf7] text-[#10213D]' : 'border-zinc-200 bg-white text-zinc-500'}`}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>

          {mode === 'upload' ? (
            <label className="block rounded-2xl border-2 border-dashed border-zinc-300 bg-white p-6 text-center cursor-pointer hover:border-[#34B678]">
              <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <Upload className="mx-auto text-[#34B678]" size={28} />
              <span className="mt-2 block text-sm font-bold text-[#10213D]">{file ? file.name : 'Tap to choose your resume (PDF, up to 2 MB)'}</span>
            </label>
          ) : (
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} maxLength={20000} placeholder="Paste your whole resume here"
              className="w-full rounded-2xl border border-zinc-300 bg-white p-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#34B678]/40" />
          )}

          {error && <p role="alert" className="text-sm font-medium text-rose-600">{error}</p>}

          <button type="submit" disabled={loading}
            className="w-full h-12 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2">
            {loading ? <><Loader2 size={16} className="animate-spin" /> Checking your resume...</> : 'Check my resume free'}
          </button>
        </form>
      )}

      {result && (
        <div className="mt-6 space-y-5" aria-live="polite">
          <div className="rounded-2xl bg-[#f4faf7] ring-1 ring-[#34B678]/20 p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#1f8a57]">Your resume score</p>
            <p className="mt-1 text-6xl font-bold text-[#10213D]">{result.score}<span className="text-2xl text-zinc-400">/100</span></p>
            <p className="mt-1 text-sm font-bold text-[#1f8a57]">{scoreWord(result.score)}</p>
          </div>

          {unlocked && result.strengths?.length > 0 && (
            <div>
              <h2 className="text-sm font-bold text-[#10213D] mb-2">What is already good</h2>
              <ul className="space-y-2">
                {result.strengths.map((s, i) => (<li key={i} className="flex gap-2 text-sm text-zinc-700"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#34B678]" />{s}</li>))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="text-sm font-bold text-[#10213D] mb-2">Fix these 3 things first</h2>
            <ol className="space-y-2">
              {result.fixes.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm text-zinc-700">
                  <Wrench size={16} className="mt-0.5 shrink-0 text-amber-600" />
                  {unlocked || i === 0 ? f : <span className="select-none blur-sm" aria-hidden="true">{f}</span>}
                </li>
              ))}
            </ol>
            {!unlocked && result.fixes.length > 1 && (
              <p className="mt-2 text-xs font-bold text-[#1f8a57]">Fixes 2 and 3 are free too. Create a free account to unlock them.</p>
            )}
          </div>

          {unlocked && result.searchTerms?.length > 0 && (
            <div>
              <h2 className="text-sm font-bold text-[#10213D] mb-2">Jobs you could search for</h2>
              <div className="flex flex-wrap gap-2">
                {result.searchTerms.map((t) => (
                  <Link key={t} to={`/jobs?q=${encodeURIComponent(t)}`} className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-bold text-[#10213D] hover:border-[#34B678]">
                    <Search size={12} /> {t}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <p className="text-sm font-bold text-[#10213D]">{unlocked ? 'Want the improved version?' : 'Unlock your full result, free'}</p>
            <p className="mt-1 text-sm text-zinc-600">{unlocked ? 'Build an improved resume, take a free skill test and get matching jobs.' : 'Create a free account (30 seconds) to see all 3 fixes, your strengths and matching job titles. Then build an improved resume and take a free skill test.'}</p>
            <Link
              to={user ? '/candidate/resume-builder' : '/register?role=jobseeker&source=resume_check'}
              onClick={() => trackEvent('resume_check_cta', { content_name: 'Free resume check' })}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 h-11 rounded-xl bg-[#10213D] text-white text-sm font-bold"
            >
              {user ? 'Open the resume builder' : 'Unlock full result free'} <ArrowRight size={16} />
            </Link>
          </div>

          <button type="button" onClick={again} className="w-full text-sm font-bold text-zinc-500 hover:text-zinc-700">Check another resume</button>
        </div>
      )}
    </div>
  );
};

export default FreeResumeCheck;
