import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocket } from '../context/SocketContext';

// Live alerts for the admin menu: when a new notification arrives (new request, ticket, message,
// review, college...) refresh the counts at once, play a soft beep, and keep the waiting total in
// the browser tab title. The sound can be switched off; the choice is remembered on this browser.
const KEY = 'adminAlertSound';
const readSoundOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };

const beep = () => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    osc.onended = () => ctx.close().catch(() => {});
  } catch { /* browsers may block sound until the page has been clicked; the badge still updates */ }
};

export default function useAdminAlerts({ enabled, total, refresh }) {
  const socket = useSocket();
  const [soundOn, setSoundOn] = useState(readSoundOn);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  useEffect(() => {
    if (!enabled || !socket) return undefined;
    const onNew = () => {
      refresh();
      if (soundRef.current) beep();
    };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [enabled, socket, refresh]);

  useEffect(() => {
    if (!enabled) return undefined;
    const base = document.title.replace(/^\(\d+\+?\)\s*/, '');
    document.title = total ? `(${total > 99 ? '99+' : total}) ${base}` : base;
    return () => { document.title = base; };
  }, [enabled, total]);

  const toggleSound = useCallback(() => {
    setSoundOn((on) => {
      const next = !on;
      try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  return { soundOn, toggleSound };
}
