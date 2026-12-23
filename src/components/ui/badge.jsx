import { cn } from '@/lib/utils';

// Tinted colours as in the reference CRM's status badges: soft fill, matching border and text.
const variants = {
  default: 'bg-primary/15 text-brand-800 border-primary/40',
  info: 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30 dark:border-blue-500/40',
  success: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:border-emerald-500/40',
  muted: 'bg-slate-500/15 text-slate-700 border-slate-500/30 dark:border-slate-500/40',
  warning: 'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:border-amber-500/40',
  danger: 'bg-red-500/15 text-red-700 border-red-500/30 dark:border-red-500/40',
  violet: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30 dark:border-violet-500/40',
  coral: 'bg-coral-400/15 text-coral-600 border-coral-400/30 dark:border-coral-400/40',
};

/** A small label. `dot` makes it a status badge (bigger, with a pulsing dot), as in the reference. */
export const Badge = ({ className, variant = 'default', dot = false, children, ...props }) => (
  <span
    className={cn(
      'inline-flex w-fit shrink-0 items-center whitespace-nowrap border text-xs',
      dot
        ? 'rounded-lg px-3 py-1.5 font-semibold shadow-sm transition-all hover:scale-105'
        : 'gap-1 rounded-md px-2 py-0.5 font-medium',
      variants[variant] || variants.default,
      className
    )}
    {...props}
  >
    {dot && <span className="mr-2 h-2 w-2 shrink-0 animate-pulse rounded-full bg-current" aria-hidden="true" />}
    {children}
  </span>
);

// The same colour for the same status on every page.
const STATUS = {
  Pending: 'warning',
  Done: 'success',
  Cancelled: 'danger',
  Available: 'success',
  'Depot Out': 'info',
  'Port In': 'coral',
  Sailed: 'default',
};

/** A status pill with a dot, e.g. <StatusPill status="Pending" />. */
export const StatusPill = ({ status, children, className, ...props }) => (
  <Badge variant={STATUS[status] || 'muted'} dot className={className} {...props}>
    {children ?? status}
  </Badge>
);
