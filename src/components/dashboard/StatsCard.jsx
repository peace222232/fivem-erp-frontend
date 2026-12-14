import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { ICON_COLORS } from './colors';

const GLOW = {
  primary: 'bg-primary/5 group-hover:bg-primary/10',
  success: 'bg-success/5 group-hover:bg-success/10',
  error: 'bg-error/5 group-hover:bg-error/10',
  info: 'bg-info/5 group-hover:bg-info/10',
  warning: 'bg-warning/5 group-hover:bg-warning/10',
};
const BORDER = {
  primary: 'hover:border-primary/30',
  success: 'hover:border-success/30',
  error: 'hover:border-error/30',
  info: 'hover:border-info/30',
  warning: 'hover:border-warning/30',
};

/** Number card from the reference: title, big number, coloured icon square and a soft glow in the corner. */
export default function StatsCard({ title, value, description, icon: Icon, colorClass = 'primary', to, valueClassName }) {
  const body = (
    <div
      className={cn(
        'group relative h-full overflow-hidden rounded-xl border bg-card px-6 py-5 shadow-sm transition-all duration-300 hover:shadow-lg',
        BORDER[colorClass]
      )}
    >
      <div className={cn('pointer-events-none absolute right-0 top-0 h-32 w-32 rounded-full blur-3xl transition-colors duration-500', GLOW[colorClass])} />
      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="text-sm font-medium tracking-wide text-muted-foreground">{title}</div>
          <div className={cn('font-mono text-3xl font-light tabular-nums text-foreground', valueClassName)}>{value || value === 0 ? value : '—'}</div>
        </div>
        <div
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border backdrop-blur-sm transition-all group-hover:scale-105',
            ICON_COLORS[colorClass]
          )}
        >
          <Icon className="h-6 w-6" />
        </div>
      </div>
      {description && <p className="relative mt-3 text-xs font-light text-muted-foreground">{description}</p>}
    </div>
  );
  return to ? (
    <Link to={to} className="block rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      {body}
    </Link>
  ) : (
    body
  );
}
