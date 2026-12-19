import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, Send } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL;
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const input = 'w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40';
const label = 'text-[11px] font-bold uppercase tracking-wide text-slate-500';

// After the fair: real counts from the site, the numbers only the admin knows, and one email to the organiser.
const FairReport = () => {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [form, setForm] = useState({ interviews: '', offers: '', note: '' });
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`${API}/job-fairs/admin/${id}/report`);
      setR(res.data);
      setForm({ interviews: res.data.interviews ?? '', offers: res.data.offers ?? '', note: res.data.note || '' });
    } catch { toast.error('Could not load the report'); }
  };
  useEffect(() => { load(); }, [id]);

  const save = async () => {
    setBusy(true);
    try { const res = await axios.patch(`${API}/job-fairs/admin/${id}/outcome`, form); setR(res.data); toast.success('Saved'); }
    catch (e) { toast.error(e.response?.data?.msg || 'Could not save'); }
    finally { setBusy(false); }
  };
  const send = async () => {
    setBusy(true);
    try { const res = await axios.post(`${API}/job-fairs/admin/${id}/send-report`, { email }); toast.success(res.data.msg); load(); }
    catch (e) { toast.error(e.response?.data?.msg || 'Could not send'); }
    finally { setBusy(false); }
  };

  if (!r) return <div className="p-8"><Loader2 className="animate-spin" /></div>;
  const stat = (t, v, hint) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="m-0 text-2xl font-bold text-slate-800">{v ?? '—'}</p>
      <p className="m-0 mt-1 text-xs font-bold text-slate-600">{t}</p>
      {hint && <p className="m-0 mt-0.5 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-8">
      <Link to="/admin/job-fairs" className="inline-flex items-center gap-1 text-sm font-bold text-slate-500"><ArrowLeft size={14} /> Job fairs</Link>
      <h1 className="m-0 mt-2 text-2xl font-bold text-slate-800">{r.title}</h1>
      <p className="mt-1 text-sm text-slate-500">{fmt(r.date)}{r.venue ? ` · ${r.venue}` : ''}{r.organiser ? ` · ${r.organiser}` : ''}</p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stat('Said "I am going"', r.going, 'Signed-in job seekers')}
        {stat('Checked in', r.checkedIn, 'Our own fairs only')}
        {stat('Stalls approved', r.stalls.approved, `${r.stalls.requested} asked, ${r.stalls.checkedIn} checked in`)}
        {stat('Interviews', r.interviews, 'Typed in below')}
        {stat('Offers', r.offers, 'Typed in below')}
      </div>

      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <p className="m-0 text-sm font-bold text-slate-800 sm:col-span-2">What the organiser told us</p>
        <label><span className={label}>Interviews held</span><input className={input} inputMode="numeric" value={form.interviews} onChange={(e) => setForm({ ...form, interviews: e.target.value })} /></label>
        <label><span className={label}>Offers made</span><input className={input} inputMode="numeric" value={form.offers} onChange={(e) => setForm({ ...form, offers: e.target.value })} /></label>
        <label className="sm:col-span-2"><span className={label}>Note for the report</span><input className={input} value={form.note} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
        <div className="sm:col-span-2"><button type="button" disabled={busy} onClick={save} className="h-10 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white disabled:opacity-60">Save numbers</button></div>
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="m-0 text-sm font-bold text-slate-800">Send the report to the organiser</p>
        <label><span className={label}>Organiser email</span><input type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></label>
        <div className="flex items-center gap-3">
          <button type="button" disabled={busy || !email} onClick={send} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#10213D] px-5 text-sm font-bold text-white disabled:opacity-60"><Send size={15} /> Send report</button>
          {r.sentAt && <span className="text-xs text-slate-500">Last sent {fmt(r.sentAt)}</span>}
        </div>
        <p className="m-0 text-[11px] text-slate-400">Only sends after the fair has ended. The email shows these numbers and asks for feedback.</p>
      </div>
    </div>
  );
};

export default FairReport;
