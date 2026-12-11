import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { FileText, Loader2, Upload, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const API = import.meta.env.VITE_API_BASE_URL;
const LABELS = { headline: 'Headline', location: 'City', preferredRole: 'Job you want', experienceLevel: 'Experience level', skills: 'Skills to add', qualification: 'Education', experience: 'Work experience' };
const LEVEL = { fresher: 'Fresher', under_2_years: 'Under 2 years', '2_to_5_years': '2 to 5 years', over_5_years: 'Over 5 years' };

const show = (key, v) => {
  if (key === 'skills') return v.join(', ');
  if (key === 'experienceLevel') return LEVEL[v] || v;
  if (key === 'qualification') return v.map((q) => [q.degree, q.institution, q.endYear].filter(Boolean).join(', ')).join(' | ');
  if (key === 'experience') return v.map((e) => [e.role, e.company, e.duration].filter(Boolean).join(', ')).join(' | ');
  return v;
};

// Fill the profile from a resume. The AI only suggests; nothing is saved until the person taps Apply,
// and only details the profile does not have yet are offered, so nothing they wrote is replaced.
const ResumePrefillCard = () => {
  const { user, refreshUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState(null);
  const [picked, setPicked] = useState({});
  const [error, setError] = useState('');

  const read = async () => {
    if (!file) { setError('Please choose your resume PDF first.'); return; }
    setBusy(true); setError('');
    try {
      const body = new FormData(); body.append('resume', file);
      const r = await axios.post(`${API}/user/resume-prefill`, body);
      const s = r.data?.suggestions || {};
      setSuggestions(s);
      setPicked(Object.fromEntries(Object.keys(s).map((k) => [k, true])));
    } catch (e) {
      setError(e.response?.data?.msg || 'Could not read the resume. Please try again.');
    } finally { setBusy(false); }
  };

  const apply = async () => {
    setBusy(true);
    try {
      const profile = {};
      for (const [k, v] of Object.entries(suggestions)) {
        if (!picked[k]) continue;
        profile[k] = k === 'skills' ? [...new Set([...(user?.profile?.skills || []), ...v])] : v;
      }
      if (!Object.keys(profile).length) { setOpen(false); return; }
      await axios.put(`${API}/user/profile`, { profile });
      await refreshUser();
      toast.success('Profile updated from your resume');
      setOpen(false); setSuggestions(null); setFile(null);
    } catch {
      toast.error('Could not update your profile. Please try again.');
    } finally { setBusy(false); }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-4 text-left hover:bg-emerald-50">
        <FileText className="shrink-0 text-[#34B678]" size={22} />
        <span className="min-w-0">
          <span className="block text-sm font-bold text-[#10213D]">Fill my profile from my resume</span>
          <span className="block text-xs text-zinc-500">Upload your PDF. We suggest details, you choose what to keep.</span>
        </span>
      </button>
    );
  }

  const keys = suggestions ? Object.keys(suggestions) : [];
  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-4">
      <p className="m-0 text-sm font-bold text-[#10213D]">Fill my profile from my resume</p>
      {!suggestions && (
        <>
          <label className="mt-3 block cursor-pointer rounded-xl border-2 border-dashed border-zinc-300 p-4 text-center hover:border-[#34B678]">
            <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <Upload className="mx-auto text-[#34B678]" size={22} />
            <span className="mt-1 block text-xs font-bold text-[#10213D]">{file ? file.name : 'Choose your resume (PDF, up to 2 MB)'}</span>
          </label>
          {error && <p role="alert" className="mt-2 text-xs font-medium text-rose-600">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={read} disabled={busy} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#059669] text-sm font-bold text-white disabled:opacity-60">
              {busy ? <><Loader2 size={15} className="animate-spin" /> Reading...</> : 'Read my resume'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl border border-zinc-200 px-4 text-sm font-bold text-zinc-500">Cancel</button>
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">We do not keep your resume file for this. Only details you accept are saved to your profile.</p>
        </>
      )}
      {suggestions && keys.length === 0 && (
        <>
          <p className="mt-3 text-sm text-zinc-600">Your profile already has everything we found in this resume. Nothing to add.</p>
          <button type="button" onClick={() => { setOpen(false); setSuggestions(null); setFile(null); }} className="mt-3 h-10 rounded-xl border border-zinc-200 px-4 text-sm font-bold text-zinc-600">Close</button>
        </>
      )}
      {suggestions && keys.length > 0 && (
        <>
          <p className="mt-2 text-xs text-zinc-500">Untick anything you do not want. Details you already have are not changed.</p>
          <ul className="mt-3 space-y-2">
            {keys.map((k) => (
              <li key={k}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 p-3">
                  <input type="checkbox" checked={!!picked[k]} onChange={(e) => setPicked((p) => ({ ...p, [k]: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[#059669]" />
                  <span className="min-w-0 text-sm"><span className="block text-xs font-bold text-zinc-500">{LABELS[k] || k}</span><span className="block break-words text-[#10213D]">{show(k, suggestions[k])}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={apply} disabled={busy} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#059669] text-sm font-bold text-white disabled:opacity-60">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Apply to my profile
            </button>
            <button type="button" onClick={() => { setSuggestions(null); setFile(null); }} className="h-10 rounded-xl border border-zinc-200 px-4 text-sm font-bold text-zinc-500">Back</button>
          </div>
        </>
      )}
    </div>
  );
};

export default ResumePrefillCard;
