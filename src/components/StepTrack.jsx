import { Check, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';

export const STEP_LOOK = {
  done: { dot: 'bg-emerald-600 text-white ring-emerald-100 dark:ring-emerald-900/40', icon: Check, text: 'text-emerald-700', line: 'bg-emerald-500' },
  pending: { dot: 'bg-red-600 text-white ring-red-100 dark:ring-red-900/40', icon: X, text: 'text-red-700', line: 'bg-red-200 dark:bg-red-900/50' },
  credit: { dot: 'bg-amber-500 text-white ring-amber-100 dark:ring-amber-900/40', icon: Clock, text: 'text-amber-700', line: 'bg-amber-300' },
};

/** "3 of 9 done · next: CAN" for a list of steps. */
export function stepSummary(steps) {
  const done = steps.filter((s) => s.state === 'done').length;
  const next = steps.find((s) => s.state !== 'done');
  return { done, total: steps.length, next };
}

/**
 * A row of steps (Booking 360 and the import step bar): green ✔ done, red ✗ pending, amber clock = CREDIT.
 * Under each step: its date and who did it when done, else the note ("1 of 2 returned").
 * `linkFor(step)` gives { go, tip } for a clickable step, or null.
 */
export default function StepTrack({ steps, linkFor = () => null }) {
  return (
    <ol className="flex overflow-x-auto pb-1">
      {steps.map((s, i) => {
        const look = STEP_LOOK[s.state] || STEP_LOOK.pending;
        const Icon = look.icon;
        const link = linkFor(s);
        const go = link?.go || null;
        const prev = i > 0 ? STEP_LOOK[steps[i - 1].state] || STEP_LOOK.pending : null;
        return (
          <li key={s.key} className="relative flex min-w-[5.75rem] flex-1 flex-col items-center text-center">
            {prev && <span className={cn('absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2', prev.line)} aria-hidden="true" />}
            <button
              type="button"
              onClick={go || undefined}
              disabled={!go}
              title={link?.tip}
              aria-label={`${s.label}: ${s.state === 'done' ? 'done' : s.state === 'credit' ? 'on credit' : 'pending'}${s.note ? `, ${s.note}` : ''}`}
              className="group relative z-10 flex flex-col items-center rounded-md px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
            >
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-full ring-4 transition-transform', look.dot, go && 'group-hover:scale-110')}>
                <Icon className="h-4 w-4" strokeWidth={3} />
              </span>
              <span className={cn('mt-2 text-xs font-semibold leading-tight', look.text, go && 'group-hover:underline')}>{s.label}</span>
            </button>
            <span className="mt-1 px-1 text-[11px] leading-snug text-muted-foreground">
              {s.state === 'done' ? (
                <>
                  {s.date ? fmtDate(s.date) : s.note}
                  {s.by && <span className="block truncate">{s.by}</span>}
                </>
              ) : (
                s.note
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
