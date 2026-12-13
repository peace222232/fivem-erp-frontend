import { cn } from '@/lib/utils';

/**
 * A friendly empty screen: an icon in a soft square, a short title, one line of help and an optional button.
 * Use it inside a table cell (colSpan) or on its own.
 */
export default function EmptyState({ icon: Icon, title, children, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-4 py-10 text-center', className)}>
      {Icon && (
        <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-sand-100 text-brand-600">
          <Icon className="h-6 w-6" />
        </div>
      )}
      {title && <div className="text-sm font-semibold text-brand-900">{title}</div>}
      {children && <div className="max-w-sm whitespace-normal text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
