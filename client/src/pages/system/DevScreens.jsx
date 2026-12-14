import { useState } from 'react';
import { Briefcase, Bookmark, Search, MessageSquare } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';

const Crash = () => { throw new Error('test crash'); };

// Local preview only (route exists only under `npm run dev`). Shows the empty states and can trigger the error screen.
const DevScreens = () => {
  const [crash, setCrash] = useState(false);
  if (crash) return <Crash />;
  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="mb-6 text-2xl font-extrabold">Screen preview (local only)</h1>
      <p className="mb-6 text-sm text-slate-600">404: open any bad address, e.g. <a className="text-emerald-700 underline" href="/this-page-does-not-exist">/this-page-does-not-exist</a>. Error screen: <button className="font-bold text-emerald-700 underline" onClick={() => setCrash(true)}>trigger a crash</button>.</p>
      <div className="grid gap-6 md:grid-cols-2">
        {[
          [Briefcase, 'No applications yet', 'Apply to a job and it shows up here.', 'Browse jobs'],
          [Bookmark, 'No saved jobs', 'Tap the bookmark on a job to keep it for later.', 'Find jobs'],
          [Search, 'No jobs match your search', 'Try fewer filters or a nearby city.', 'Clear filters'],
          [MessageSquare, 'No messages yet', 'When a recruiter writes to you, it appears here.', null],
        ].map(([icon, title, text, cta]) => (
          <div key={title} className="rounded-2xl border border-slate-200 bg-white">
            <EmptyState compact icon={icon} title={title} text={text} action={cta && <button className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white">{cta}</button>} />
          </div>
        ))}
      </div>
    </main>
  );
};

export default DevScreens;
