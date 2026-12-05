import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import TurnstileWidget, { turnstileEnabled } from '@/components/common/TurnstileWidget';

// "Continue with WhatsApp": enter a mobile number, get a 6-digit code on WhatsApp, enter it to sign in.
// Shows nothing unless the server has WhatsApp login switched on.
const API = import.meta.env.VITE_API_BASE_URL || '';

const WhatsAppIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <rect width="24" height="24" rx="5" fill="#25D366" />
    <path fill="#fff" d="M12 4.5a7.4 7.4 0 00-6.3 11.2L4.6 19.5l3.9-1a7.4 7.4 0 103.5-14zm0 13.5c-1.1 0-2.1-.3-3-.8l-.3-.2-2.1.5.6-2-.2-.3A6 6 0 1112 18zm3.3-4.5c-.2-.1-1.1-.5-1.3-.6-.2-.1-.3-.1-.4.1l-.6.7c-.1.1-.2.1-.4 0a4.9 4.9 0 01-2.4-2.1c-.2-.3.2-.3.5-.9.1-.1 0-.2 0-.3l-.6-1.4c-.1-.3-.3-.3-.4-.3h-.4a.7.7 0 00-.5.2 2 2 0 00-.6 1.5c0 .9.6 1.7.7 1.8.1.1 1.3 2.1 3.3 2.9 1.2.5 1.7.5 2.3.4.4-.1 1.1-.5 1.3-.9.2-.5.2-.8.1-.9l-.3-.2z" />
  </svg>
);

const buttonClass =
  'flex w-full items-center justify-center gap-3 h-11 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50';
const inputClass = 'w-full h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-[#20AF77]';
const primaryClass = 'w-full h-11 rounded-lg bg-[#20AF77] text-sm font-semibold text-white disabled:opacity-60';

const WhatsAppLogin = () => {
  const { completeSocialLogin } = useAuth();
  const navigate = useNavigate();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState('phone'); // phone | code
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [botToken, setBotToken] = useState('');
  const [botReset, setBotReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let alive = true;
    axios.get(`${API}/auth/whatsapp/status`).then(r => { if (alive) setEnabled(!!r.data?.enabled); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!enabled) return null;

  const sendCode = async (e) => {
    e?.preventDefault();
    setBusy(true); setMsg('');
    try {
      const { data } = await axios.post(`${API}/auth/whatsapp/request`, { phone, turnstileToken: botToken });
      setStep('code');
      setMsg(data.sent === 'email'
        ? `WhatsApp could not deliver, so we emailed the code to ${data.maskedEmail}.`
        : 'We sent a 6-digit code to your WhatsApp.');
    } catch (err) {
      setMsg(err.response?.data?.msg || 'Could not send the code. Please try again.');
      setBotReset(n => n + 1); setBotToken('');
    } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const { data } = await axios.post(`${API}/auth/whatsapp/verify`, { phone, code });
      const result = await completeSocialLogin(data.token, data.user);
      navigate(result.success ? result.redirect : '/login');
    } catch (err) {
      setMsg(err.response?.data?.msg || 'Could not sign you in. Please try again.');
    } finally { setBusy(false); }
  };

  if (!open) {
    return (
      <button type="button" className={buttonClass} onClick={() => setOpen(true)}>
        <WhatsAppIcon /> Continue with WhatsApp
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      {step === 'phone' ? (
        <form onSubmit={sendCode} className="space-y-3">
          <label className="block text-sm font-medium text-slate-700" htmlFor="wa-phone">Mobile number (India)</label>
          <input id="wa-phone" className={inputClass} inputMode="numeric" autoComplete="tel" placeholder="98765 43210"
            value={phone} onChange={(e) => setPhone(e.target.value)} />
          {turnstileEnabled() && <TurnstileWidget onToken={setBotToken} resetKey={botReset} />}
          <button className={primaryClass} disabled={busy || !phone || (turnstileEnabled() && !botToken)}>
            {busy ? 'Sending…' : 'Send code on WhatsApp'}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <label className="block text-sm font-medium text-slate-700" htmlFor="wa-code">Enter the 6-digit code</label>
          <input id="wa-code" className={inputClass} inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            placeholder="______" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <button className={primaryClass} disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'}</button>
          <button type="button" className="w-full text-xs text-slate-500 underline" onClick={() => { setStep('phone'); setCode(''); setMsg(''); setBotReset(n => n + 1); setBotToken(''); }}>
            Use a different number or resend
          </button>
        </form>
      )}
      {msg && <p className="text-xs text-slate-600 m-0" role="status">{msg}</p>}
    </div>
  );
};

export default WhatsAppLogin;
