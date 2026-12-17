import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Loader2, ExternalLink } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const API = import.meta.env.VITE_API_BASE_URL;
const empty = { title: '', employerName: '', applyUrl: '', sourceName: '', location: '', jobType: 'Full-time', workMode: 'On-site', vacancies: 1, description: '', lastDate: '' };

// Dates are shown and typed in India time, the same day the server closes the job (end of that day).
const istDay = (d) => (d ? new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '');
const showDay = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : 'n/a');
const fromJob = (j) => ({
  title: j.title || '', employerName: j.externalApply?.employerName || '', applyUrl: j.externalApply?.url || '', sourceName: j.externalApply?.sourceName || '',
  location: j.location || '', jobType: j.jobType || 'Full-time', workMode: j.workMode || 'On-site', vacancies: j.vacancies || 1, description: j.description || '', lastDate: istDay(j.validThrough)
});

// Jobs found on Google or an employer's careers page. Candidates apply on the employer's site, not here.
// Two steps: "Save draft" keeps the job private; "Preview and publish" shows everything once more and only then makes it live.
const ExternalJobs = () => {
  const [params] = useSearchParams();
  // Coming from Admin > Government jobs: the notice's title and link are filled in; add a short description in your own words.
  // This only fills the form. Nothing is saved or shown to job seekers until you save a draft and publish it.
  const [form, setForm] = useState(() => ({ ...empty, title: (params.get('title') || '').slice(0, 200), applyUrl: params.get('url') || '', sourceName: params.get('source') || '', description: (params.get('desc') || '').slice(0, 600), vacancies: Math.max(1, Number(params.get('vac')) || 1), lastDate: /^\d{4}-\d{2}-\d{2}$/.test(params.get('last') || '') ? params.get('last') : '' }));
  const [editingId, setEditingId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const today = istDay(new Date());

  const load = async () => {
    try { const r = await axios.get(`${API}/admin/external-jobs`); setJobs(r.data.jobs || []); }
    catch { toast.error('Could not load the list'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const saveDraft = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) await axios.patch(`${API}/admin/external-jobs/${editingId}`, form);
      else await axios.post(`${API}/admin/external-jobs`, { ...form, draft: true });
      toast.success('Draft saved. It is not public yet. Use "Preview and publish" below.');
      setForm(empty);
      setEditingId(null);
      load();
    } catch (err) { toast.error(err.response?.data?.msg || 'Could not save the draft'); }
    finally { setSaving(false); }
  };

  const edit = (j) => { setForm(fromJob(j)); setEditingId(j._id); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const cancelEdit = () => { setForm(empty); setEditingId(null); };

  const publish = async () => {
    if (!preview) return;
    setPublishing(true);
    try {
      await axios.post(`${API}/admin/external-jobs/${preview._id}/publish`);
      toast.success('Published. Candidates will apply on the employer site.');
      setPreview(null);
      load();
    } catch (err) { toast.error(err.response?.data?.msg || 'Could not publish the job'); }
    finally { setPublishing(false); }
  };

  const removeDraft = async (j) => {
    if (!window.confirm('Delete this draft? It was never published.')) return;
    try {
      await axios.delete(`${API}/admin/external-jobs/${j._id}`);
      if (editingId === j._id) cancelEdit();
      toast.success('Draft deleted.');
      load();
    } catch (err) { toast.error(err.response?.data?.msg || 'Could not delete the draft'); }
  };

  const drafts = jobs.filter((j) => j.status === 'draft');
  const live = jobs.filter((j) => j.status !== 'draft');
  const field = 'w-full rounded-md border border-slate-200 px-3 py-2 text-sm';
  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Web jobs</h1>
        <p className="text-sm text-slate-500 mt-1">For jobs found on Google or a careers page. The Apply button sends candidates to the employer's own link. Write the description in your own words and name the source. Never paste money-asking or WhatsApp-only jobs.</p>
      </div>
      <Card className="p-4 md:p-6">
        {editingId && <p className="text-sm text-amber-700 mb-3">Editing a draft. <button type="button" onClick={cancelEdit} className="underline">Cancel and start a new one</button></p>}
        <form onSubmit={saveDraft} className="grid gap-3 md:grid-cols-2">
          <Input required placeholder="Job title" value={form.title} onChange={set('title')} />
          <Input required placeholder="Real employer name" value={form.employerName} onChange={set('employerName')} />
          <Input required className="md:col-span-2" placeholder="Apply link (https://...) from the employer's site" value={form.applyUrl} onChange={set('applyUrl')} />
          <Input placeholder="Source, e.g. Company careers page" value={form.sourceName} onChange={set('sourceName')} />
          <Input required placeholder="City, e.g. Puducherry" value={form.location} onChange={set('location')} />
          <select className={field} value={form.jobType} onChange={set('jobType')}>
            {['Full-time', 'Part-time', 'Contract', 'Internship'].map((t) => <option key={t}>{t}</option>)}
          </select>
          <select className={field} value={form.workMode} onChange={set('workMode')}>
            {['On-site', 'Remote', 'Hybrid'].map((t) => <option key={t}>{t}</option>)}
          </select>
          <label className="text-xs text-slate-500 md:col-span-2">
            Last date to apply (the job closes itself at the end of this day). Leave empty for 30 days.
            <input type="date" min={today} className={`${field} mt-1`} value={form.lastDate} onChange={set('lastDate')} />
          </label>
          <textarea required minLength={30} rows={5} className={`${field} md:col-span-2`} placeholder="Short description in your own words (role, who can apply, how many openings)" value={form.description} onChange={set('description')} />
          <Button type="submit" disabled={saving} className="md:col-span-2">{saving ? <Loader2 className="animate-spin" size={16} /> : editingId ? 'Save changes to draft' : 'Save draft'}</Button>
          <p className="text-xs text-slate-500 md:col-span-2">A draft is private. You check it once more in "Preview and publish" before job seekers can see it.</p>
        </form>
      </Card>

      {drafts.length > 0 && (
        <Card className="p-4 md:p-6 border-amber-200">
          <h2 className="font-semibold text-slate-900 mb-3">Drafts waiting for your OK</h2>
          <ul className="divide-y divide-slate-100">
            {drafts.map((j) => (
              <li key={j._id} className="py-3 flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{j.title} <span className="text-slate-400 font-normal">at {j.externalApply?.employerName}</span> <span className="ml-1 rounded bg-amber-100 text-amber-800 text-[10px] uppercase px-1.5 py-0.5">Draft</span></p>
                  <p className="text-xs text-slate-500">{j.location} · closes {showDay(j.validThrough)}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Button type="button" variant="outline" size="sm" onClick={() => edit(j)}>Edit</Button>
                  <Button type="button" size="sm" onClick={() => setPreview(j)}>Preview and publish</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => removeDraft(j)}>Delete draft</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-4 md:p-6">
        <h2 className="font-semibold text-slate-900 mb-3">Posted web jobs</h2>
        {loading ? <Loader2 className="animate-spin" /> : live.length === 0 ? <p className="text-sm text-slate-500">None yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {live.map((j) => (
              <li key={j._id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{j.title} <span className="text-slate-400 font-normal">at {j.externalApply?.employerName}</span></p>
                  <p className="text-xs text-slate-500">{j.location} · {j.status}{j.hiddenFromPublic ? ' · hidden' : ''} · closes {showDay(j.validThrough)}</p>
                  <a href={j.externalApply?.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary inline-flex items-center gap-1">Check the link still works <ExternalLink size={12} /></a>
                </div>
                <div className="text-right shrink-0"><p className="text-lg font-semibold">{j.externalApply?.clicks || 0}</p><p className="text-[10px] uppercase text-slate-400">apply clicks</p></div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {preview && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Preview before publishing">
          <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Check once, then publish</h2>
            <dl className="text-sm space-y-2">
              <div><dt className="text-xs uppercase text-slate-400">Job title</dt><dd className="text-slate-900">{preview.title}</dd></div>
              <div><dt className="text-xs uppercase text-slate-400">Real employer</dt><dd className="text-slate-900">{preview.externalApply?.employerName}</dd></div>
              <div><dt className="text-xs uppercase text-slate-400">City and type</dt><dd className="text-slate-900">{preview.location} · {preview.jobType} · {preview.workMode} · {preview.vacancies || 1} opening(s)</dd></div>
              <div><dt className="text-xs uppercase text-slate-400">Closes</dt><dd className="text-slate-900">End of {showDay(preview.validThrough)} (India time)</dd></div>
              <div><dt className="text-xs uppercase text-slate-400">Apply link</dt><dd><a href={preview.externalApply?.url} target="_blank" rel="noopener noreferrer" className="text-primary break-all inline-flex items-center gap-1">{preview.externalApply?.url} <ExternalLink size={12} /></a></dd></div>
              <div><dt className="text-xs uppercase text-slate-400">Source</dt><dd className="text-slate-900">{preview.externalApply?.sourceName || 'not given'}</dd></div>
              <div><dt className="text-xs uppercase text-slate-400">Description</dt><dd className="text-slate-900 whitespace-pre-wrap">{preview.description}</dd></div>
            </dl>
            <p className="text-xs text-slate-500">Open the apply link and check it works. After you publish, job seekers can see this job.</p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => { const j = preview; setPreview(null); edit(j); }}>Back to edit</Button>
              <Button type="button" disabled={publishing} onClick={publish}>{publishing ? <Loader2 className="animate-spin" size={16} /> : 'Publish'}</Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default ExternalJobs;
