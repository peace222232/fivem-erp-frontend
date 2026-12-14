import { cn } from '@/lib/utils';
import { ICON_COLORS } from './colors';

/** Card with a coloured icon, title and description on top, a line under it, then the content (as in the reference). */
export default function SectionCard({ title, description, icon: Icon, iconColor = 'primary', action, children, className, contentClassName, ...rest }) {
  return (
    <section {...rest} className={cn('rounded-xl border bg-card text-card-foreground shadow-sm transition-shadow duration-300 hover:shadow-md', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border backdrop-blur-sm', ICON_COLORS[iconColor])}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg font-semibold leading-tight text-foreground">{title}</h3>
            {description && <p className="mt-0.5 text-sm font-light text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn('p-4 sm:p-6', contentClassName)}>{children}</div>
    </section>
  );
}
