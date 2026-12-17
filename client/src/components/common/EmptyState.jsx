import { motion, useReducedMotion } from 'framer-motion';
import { Inbox } from 'lucide-react';

// One shared "nothing here yet" look for lists: jobs, applications, saved jobs, messages, search results.
// Use: <EmptyState icon={Briefcase} title="No applications yet" text="Apply to a job and it shows up here." action={<Link ...>Browse jobs</Link>} />
const EmptyState = ({ icon: Icon = Inbox, title, text, action, compact = false }) => {
  const calm = useReducedMotion();
  return (
    <motion.div role="status" initial={calm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}
      className={`mx-auto flex max-w-md flex-col items-center text-center ${compact ? 'py-8' : 'py-16'}`}>
      <motion.div animate={calm ? undefined : { y: [0, -6, 0] }} transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
        className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 ring-1 ring-emerald-100 dark:from-emerald-950 dark:to-teal-950 dark:ring-emerald-900">
        <Icon className="h-7 w-7 text-emerald-600" strokeWidth={1.75} aria-hidden="true" />
      </motion.div>
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h3>
      {text && <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  );
};

export default EmptyState;
