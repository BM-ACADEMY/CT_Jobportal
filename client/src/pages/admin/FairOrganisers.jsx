import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Handshake, Loader2, Plus, AlertCircle, Phone } from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL;
const TYPES = [['district_office', 'District employment office'], ['college', 'College (campus fair)'], ['company', 'Company or consultancy'], ['association', 'Association or chamber'], ['own', 'Our own fair'], ['other', 'Other']];
const PACKAGES = [['', 'Not chosen'], ['free_listing', 'Free listing'], ['promotion_pack', 'Promotion pack'], ['stalls', 'Stalls'], ['not_decided', 'Not decided']];
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const input = 'w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40';
const label = 'text-[11px] font-bold uppercase tracking-wide text-slate-500';

// Job fair organisers from first call to the report after the fair. Package names only: prices are not decided yet.
const FairOrganisers = () => {
  const [data, setData] = useState({ organisers: [], summary: { counts: {}, overdue: 0, total: 0 }, stages: [] });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all | overdue | <stage key>
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'district_office', contactPerson: '', phone: '', source: '', owner: '' });
  const [edit, setEdit] = useState({});
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try { const r = await axios.get(`${API}/admin/fair-organisers`); setData(r.data); }
    catch { toast.error('Could not load the organisers'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const stageLabel = useMemo(() => Object.fromEntries(data.stages.map((s) => [s.key, s.label])), [data.stages]);
  const shown = data.organisers.filter((o) => (filter === 'all' ? true : filter === 'overdue' ? o.overdue : o.stage === filter));

  const add = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await axios.post(`${API}/admin/fair-organisers`, form); toast.success('Organiser added'); setForm({ name: '', type: 'district_office', contactPerson: '', phone: '', source: '', owner: '' }); setAdding(false); load(); }
    catch (err) { toast.error(err.response?.data?.msg || 'Could not add'); }
    finally { setSaving(false); }
  };

  const open = (o) => {
    setOpenId(o._id === openId ? null : o._id);
    setEdit({ stage: o.stage, nextAction: o.nextAction || '', nextActionDate: day(o.nextActionDate), owner: o.owner || '', packageName: o.packageName || '', lostReason: o.lostReason || '', notes: o.notes || '', phone: o.phone || '', contactPerson: o.contactPerson || '' });
  };
  const save = async (o) => {
    setSaving(true);
    try { await axios.patch(`${API}/admin/fair-organisers/${o._id}`, { ...edit, nextActionDate: edit.nextActionDate || null, lastContactAt: new Date().toISOString() }); toast.success('Saved'); setOpenId(null); load(); }
    catch (err) { toast.error(err.response?.data?.msg || 'Could not save'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="p-8"><Loader2 className="animate-spin" /></div>;
  const chip = (key, text, count) => (
    <button key={key} type="button" onClick={() => setFilter(key)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${filter === key ? 'border-emerald-500 bg-emerald-50 text-slate-800' : 'border-slate-200 bg-white text-slate-500'}`}>{text}{count !== undefined ? ` (${count})` : ''}</button>
  );

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="m-0 flex items-center gap-2 text-2xl font-bold text-slate-800"><Handshake className="text-emerald-600" /> Fair organisers</h1>
          <p className="mt-1 text-sm text-slate-500">Every organiser from the first call to the report after the fair. Update the stage and the next action every time you talk to them.</p>
        </div>
        <button type="button" onClick={() => setAdding(!adding)} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white"><Plus size={16} /> Add</button>
      </div>

      {adding && (
        <form onSubmit={add} className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className={label}>Organiser name</span><input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label><span className={label}>Type</span><select className={input} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{TYPES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label><span className={label}>Owner</span><input className={input} value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="Who follows up" /></label>
          <label><span className={label}>Contact person</span><input className={input} value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></label>
          <label><span className={label}>Phone</span><input className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" /></label>
          <label className="sm:col-span-2"><span className={label}>Why them / where we found them</span><input className={input} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} /></label>
          <div className="sm:col-span-2"><button type="submit" disabled={saving} className="h-10 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Adding...' : 'Add organiser'}</button></div>
        </form>
      )}

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Filter by stage">
        {chip('all', 'All', data.summary.total)}
        {data.summary.overdue > 0 && chip('overdue', 'Overdue', data.summary.overdue)}
        {data.stages.map((s) => chip(s.key, s.label, data.summary.counts[s.key] || 0))}
      </div>

      <ul className="mt-4 space-y-3">
        {shown.length === 0 && <li className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">No organisers here yet.</li>}
        {shown.map((o) => (
          <li key={o._id} className="rounded-2xl border border-slate-200 bg-white">
            <button type="button" onClick={() => open(o)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">{o.name}</span>
                <span className="block text-xs text-slate-500">{stageLabel[o.stage] || o.stage}{o.owner ? ` · ${o.owner}` : ''}{o.contactPerson ? ` · ${o.contactPerson}` : ''}</span>
                {o.nextAction && <span className="mt-1 block text-xs text-slate-600">Next: {o.nextAction}{o.nextActionDate ? ` (${new Date(o.nextActionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})` : ''}</span>}
              </span>
              {o.overdue && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700"><AlertCircle size={12} /> Overdue</span>}
            </button>
            {openId === o._id && (
              <div className="grid gap-3 border-t border-slate-100 p-4 sm:grid-cols-2">
                {o.phone && <a href={`tel:${o.phone}`} className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 sm:col-span-2"><Phone size={14} /> {o.phone}</a>}
                <label><span className={label}>Stage</span><select className={input} value={edit.stage} onChange={(e) => setEdit({ ...edit, stage: e.target.value })}>{data.stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
                <label><span className={label}>Package</span><select className={input} value={edit.packageName} onChange={(e) => setEdit({ ...edit, packageName: e.target.value })}>{PACKAGES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
                <label><span className={label}>Next action</span><input className={input} value={edit.nextAction} onChange={(e) => setEdit({ ...edit, nextAction: e.target.value })} /></label>
                <label><span className={label}>Next action date</span><input type="date" className={input} value={edit.nextActionDate} onChange={(e) => setEdit({ ...edit, nextActionDate: e.target.value })} /></label>
                <label><span className={label}>Owner</span><input className={input} value={edit.owner} onChange={(e) => setEdit({ ...edit, owner: e.target.value })} /></label>
                <label><span className={label}>Phone</span><input className={input} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} inputMode="tel" /></label>
                {edit.stage === 'lost' && <label className="sm:col-span-2"><span className={label}>Why lost (required)</span><input className={input} value={edit.lostReason} onChange={(e) => setEdit({ ...edit, lostReason: e.target.value })} /></label>}
                <label className="sm:col-span-2"><span className={label}>Notes</span><textarea rows={3} className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></label>
                <div className="flex gap-2 sm:col-span-2">
                  <button type="button" onClick={() => save(o)} disabled={saving} className="h-10 rounded-xl bg-emerald-600 px-5 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Saving...' : 'Save'}</button>
                  <button type="button" onClick={() => setOpenId(null)} className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-500">Close</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FairOrganisers;
