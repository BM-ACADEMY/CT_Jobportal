import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Lock, Clock, Eye, Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAdminAccess, requestPageAccess, refreshAdminAccess, LEVEL_WORD } from '../../hooks/useAdminAccess';

// V2-22: wraps every dashboard page. For a Limited admin (second admin login) an admin page without approval
// shows a lock and "Get access from admin" instead of the page; an approved page shows its level at the top.
// Owners and every other role see the page exactly as before.
const LockedPage = ({ page, pending }) => {
  const [sent, setSent] = useState(pending);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ask = async () => {
    setBusy(true); setError('');
    try { await requestPageAccess(page.key); setSent(true); } catch (e) { setError(e.response?.data?.msg || 'Could not send the request. Please try again.'); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4" data-testid="locked-page">
      <div className="max-w-md w-full rounded-2xl bg-white ring-1 ring-slate-200 p-6 text-center space-y-3">
        <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center"><Lock className="text-slate-500" size={22} /></div>
        <h1 className="text-lg font-bold text-slate-900 m-0">{page.label}</h1>
        {page.never ? (
          <p className="text-sm text-slate-600 m-0">Only the Owner can use this page.</p>
        ) : sent ? (
          <>
            <p className="text-sm text-slate-600 m-0 flex items-center justify-center gap-1.5" data-testid="request-sent"><Clock size={15} /> Request sent. Waiting for the admin to approve it.</p>
            <button type="button" onClick={() => refreshAdminAccess()} className="text-sm font-semibold text-emerald-700 underline">Check again</button>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-600 m-0">You don't have access to this page yet.</p>
            <button type="button" onClick={ask} disabled={busy} data-testid="get-access" className="inline-flex h-11 px-5 items-center rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm">
              {busy ? 'Sending…' : 'Get access from admin'}
            </button>
          </>
        )}
        {error && <p className="text-sm text-rose-600 m-0">{error}</p>}
        <Link to="/admin/dashboard" className="block text-xs text-slate-500 underline">Back to the dashboard</Link>
      </div>
    </div>
  );
};

const AdminPageGate = ({ children }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const a = useAdminAccess(user, pathname);
  if (!a.isLimited || !pathname.startsWith('/admin')) return children;
  if (!a.loaded) return null;
  const { locked, page, have, pending } = a.forPath(pathname);
  if (locked && page) return <LockedPage key={page.key} page={page} pending={pending} />;
  return (
    <>
      {page && have && have !== 'full' && (
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-xs font-bold text-sky-800" data-testid="access-tag">
          {have === 'view' ? <Eye size={13} /> : <Pencil size={13} />} Your access: {LEVEL_WORD[have]}
        </div>
      )}
      {children}
    </>
  );
};

export default AdminPageGate;
