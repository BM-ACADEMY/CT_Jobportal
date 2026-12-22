import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Bot, Loader2, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const API = import.meta.env.VITE_API_BASE_URL;
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never');
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const STATUS = { ok: 'Done', error: 'Failed', paused: 'Skipped (paused)', budget: 'Skipped (limit reached)' };
const agentLabel = (agents, key) => agents.find((a) => a.key === key)?.label || key;

// One page for all AI agents: is each one on or paused, what did it do last, and what has the AI cost this month.
const AgentsPanel = () => {
  const [data, setData] = useState(null);
  const [limit, setLimit] = useState('');
  const [saving, setSaving] = useState(false);
  const [res, setRes] = useState(null);
  const [days, setDays] = useState(30);

  const load = async () => {
    try {
      const r = await axios.get(`${API}/admin/agents`);
      setData(r.data);
      setLimit(String(r.data.budgetInr));
    } catch { toast.error('Could not load the agents'); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { axios.get(`${API}/admin/agents/results`, { params: { days } }).then((r) => setRes(r.data)).catch(() => setRes(null)); }, [days]);

  const setPaused = async (a, paused) => {
    try { await axios.put(`${API}/admin/agents/${a.key}/paused`, { paused }); toast.success(paused ? `${a.label} paused` : `${a.label} resumed`); load(); }
    catch { toast.error('Could not change this agent'); }
  };
  const saveLimit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try { await axios.put(`${API}/admin/agents/budget`, { monthlyBudgetInr: Number(limit) }); toast.success('Monthly AI limit saved'); load(); }
    catch (err) { toast.error(err.response?.data?.msg || 'Could not save the limit'); }
    finally { setSaving(false); }
  };

  if (!data) return <div className="p-10 flex justify-center"><Loader2 className="animate-spin" /></div>;
  const pct = data.budgetInr > 0 ? Math.min(100, Math.round((data.spentInr / data.budgetInr) * 100)) : 100;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Bot className="text-[#20AF77]" />
        <div>
          <h1 className="text-xl font-bold text-[#091C3D] m-0">AI agents</h1>
          <p className="text-sm text-zinc-500 m-0">They only prepare or suggest. People approve anything external or financial.</p>
        </div>
      </div>

      <div className="rounded-xl border bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="m-0 font-semibold text-[#091C3D]">AI spend this month: {rupees(data.spentInr)} of {rupees(data.budgetInr)}</p>
          <span className="text-xs text-zinc-500">{pct}% used</span>
        </div>
        <div className="h-2 rounded bg-zinc-100 overflow-hidden"><div className="h-full bg-[#20AF77]" style={{ width: `${pct}%` }} /></div>
        <p className="m-0 text-xs text-zinc-500">When the limit is reached the agents stop using AI until next month. {data.costNote}</p>
        <form onSubmit={saveLimit} className="flex flex-wrap items-center gap-2">
          <label htmlFor="agent-limit" className="text-sm text-zinc-700">Monthly AI limit (₹)</label>
          <Input id="agent-limit" className="w-32" inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value.replace(/[^\d.]/g, ''))} />
          <Button disabled={saving || limit === ''}>{saving ? 'Saving…' : 'Save limit'}</Button>
        </form>
      </div>

      {res && (
        <div className="rounded-xl border bg-white p-4 space-y-3" data-testid="agent-results">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="m-0 font-semibold text-[#091C3D]">What the agents achieved (last {res.days} days)</p>
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="text-sm border rounded px-2 py-1">
              <option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option>
            </select>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div><p className="m-0 text-xs text-zinc-500">Revenue from sales agent mails</p><p className="m-0 text-lg font-bold text-[#091C3D]">{rupees(res.sales.revenueInr)}</p></div>
            <div><p className="m-0 text-xs text-zinc-500">Free users who paid</p><p className="m-0 text-lg font-bold text-[#091C3D]">{res.sales.buyers} of {res.sales.usersMailed} mailed</p></div>
            <div><p className="m-0 text-xs text-zinc-500">AI cost</p><p className="m-0 text-lg font-bold text-[#091C3D]">{rupees(res.agents.reduce((a, x) => a + x.aiCostInr, 0))}</p></div>
            <div><p className="m-0 text-xs text-zinc-500">Agent runs (failed)</p><p className="m-0 text-lg font-bold text-[#091C3D]">{res.agents.reduce((a, x) => a + x.runs, 0)} ({res.agents.reduce((a, x) => a + x.failedRuns, 0)})</p></div>
          </div>
          <p className="m-0 text-xs text-zinc-500">{res.sales.note}</p>
          {res.agents.length === 0 ? <p className="m-0 text-sm text-zinc-500">Nothing yet. Results appear after the agents start running.</p> : (
            <div className="space-y-2">
              {res.agents.map((a) => (
                <div key={a.agent} className="border-t pt-2">
                  <p className="m-0 text-sm font-semibold text-[#091C3D]">{agentLabel(data.agents, a.agent)} <span className="font-normal text-zinc-500">· {a.runs} runs · {rupees(a.aiCostInr)} AI</span></p>
                  <p className="m-0 text-sm text-zinc-600">{a.achievements.length ? a.achievements.map((x) => `${x.label}: ${x.count}`).join(' · ') : 'No results recorded yet'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {data.agents.map((a) => (
          <div key={a.key} className="rounded-xl border bg-white p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="m-0 font-semibold text-[#091C3D]">{a.label}</p>
                <p className="m-0 text-xs text-zinc-500">{a.schedule}</p>
              </div>
              <span className={`text-xs rounded-full px-2 py-0.5 ${!a.switchedOn ? 'bg-zinc-100 text-zinc-600' : a.paused ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                {!a.switchedOn ? 'Off on server' : a.paused ? 'Paused' : 'Running'}
              </span>
            </div>
            <p className="m-0 text-sm text-zinc-600">{a.description}</p>
            <p className="m-0 text-xs text-zinc-500">
              Last run: {a.lastRun ? `${when(a.lastRun.at)} · ${STATUS[a.lastRun.status] || a.lastRun.status}` : 'never'}
              {a.lastRun?.summary ? ` · ${a.lastRun.summary}` : ''}{a.lastRun?.error ? ` · ${a.lastRun.error}` : ''}
            </p>
            <p className="m-0 text-xs text-zinc-500">This month: {a.runsThisMonth} runs · {a.aiCallsThisMonth} AI calls · {rupees(a.costThisMonthInr)}{a.errorsThisMonth ? ` · ${a.errorsThisMonth} failed` : ''}</p>
            {!a.switchedOn && <p className="m-0 text-xs text-zinc-500">To start it, Sneha sets <code>{a.flagEnv}=true</code> on the server.</p>}
            <Button variant="outline" size="sm" onClick={() => setPaused(a, !a.paused)}>
              {a.paused ? <><Play size={14} className="mr-1" /> Resume</> : <><Pause size={14} className="mr-1" /> Pause</>}
            </Button>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white p-4">
        <p className="m-0 mb-2 font-semibold text-[#091C3D]">Last 24 hours</p>
        {data.recent.length === 0 ? <p className="m-0 text-sm text-zinc-500">No agent has run yet.</p> : (
          <ul className="m-0 p-0 list-none divide-y">
            {data.recent.map((r, i) => (
              <li key={i} className="py-2 text-sm flex flex-wrap gap-x-3 gap-y-1">
                <span className="text-zinc-500 w-28">{when(r.at)}</span>
                <span className="font-medium">{agentLabel(data.agents, r.agent)}</span>
                <span className="text-zinc-600">{STATUS[r.status] || r.status}</span>
                {r.costInr > 0 && <span className="text-zinc-500">{rupees(r.costInr)}</span>}
                {(r.summary || r.error) && <span className="text-zinc-500 min-w-0 break-words">{r.summary || r.error}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AgentsPanel;
