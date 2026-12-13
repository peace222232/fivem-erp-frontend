import { cn } from '@/lib/utils';

const variants = {
  default: 'bg-brand-50 text-brand-800 ring-brand-100',
  info: 'bg-brand-50 text-brand-800 ring-brand-100',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  muted: 'bg-sand-100 text-slate-600 ring-sand-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-red-50 text-red-700 ring-red-200',
  coral: 'bg-coral-50 text-coral-600 ring-coral-100',
};

const dots = {
  default: 'bg-brand-400',
  info: 'bg-brand-400',
  success: 'bg-emerald-500',
  muted: 'bg-slate-400',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  coral: 'bg-coral-400',
};

/** A small rounded label. `dot` adds a coloured dot in front, used for statuses. */
export const Badge = ({ className, variant = 'default', dot = false, children, ...props }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
      variants[variant] || variants.default,
      className
    )}
    {...props}
  >
    {dot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', dots[variant] || dots.default)} aria-hidden="true" />}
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
};

/** A status pill with a dot, e.g. <StatusPill status="Pending" />. */
export const StatusPill = ({ status, children, className }) => (
  <Badge variant={STATUS[status] || 'muted'} dot className={className}>
    {children ?? status}
  </Badge>
);
