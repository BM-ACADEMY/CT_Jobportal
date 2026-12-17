import { motion, useReducedMotion } from 'framer-motion';
import ThemeToggle from './ThemeToggle';

// Shared full-screen look for 404, error and similar screens: soft green glow, a floating
// badge, big headline, one main action. Same family feel as the rest of the site (green on light).
// Motion is switched off for people who ask their device for less motion.
const StatusScreen = ({ code, icon: Icon, title, text, children }) => {
  const calm = useReducedMotion();
  const float = calm ? {} : { y: [0, -10, 0], transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' } };
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-b from-emerald-50 via-white to-teal-50 px-5 py-16 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <motion.div animate={calm ? undefined : { scale: [1, 1.15, 1] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-emerald-300/30 blur-3xl" />
        <motion.div animate={calm ? undefined : { scale: [1.1, 1, 1.1] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }} className="absolute -bottom-28 -right-20 h-96 w-96 rounded-full bg-teal-300/30 blur-3xl" />
      </div>
      <motion.section initial={calm ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="relative w-full max-w-md text-center">
        <motion.div animate={float} className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-white shadow-xl shadow-emerald-200/60 ring-1 ring-emerald-100 dark:bg-slate-800 dark:ring-slate-700">
          {Icon && <Icon className="h-9 w-9 text-emerald-600" strokeWidth={1.75} aria-hidden="true" />}
        </motion.div>
        {code && <p className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-7xl font-black tracking-tight text-transparent sm:text-8xl">{code}</p>}
        <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-slate-100 sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-base leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">{children}</div>
      </motion.section>
    </main>
  );
};

export const primaryBtn = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:-translate-y-0.5 hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2';
export const ghostBtn = 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-6 py-3 text-sm font-bold text-emerald-800 transition hover:-translate-y-0.5 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 dark:border-slate-600 dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-slate-700';

export default StatusScreen;
