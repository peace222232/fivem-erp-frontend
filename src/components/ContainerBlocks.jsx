import { cn } from '@/lib/utils';

const MAX_BLOCKS = 12;

/**
 * One small block per container: filled blue = out of the depot, outlined = still to go.
 * Over 12 containers it shows a thin bar instead, so the row stays short.
 */
export default function ContainerBlocks({ label, quantity = 0, out = 0, className }) {
  const done = quantity > 0 && out >= quantity;
  const title = `${label ? `${label}: ` : ''}${out} of ${quantity} out of the depot`;
  return (
    <div className={cn('flex items-center gap-2', className)} title={title}>
      {label && <span className="min-w-[2.5rem] shrink-0 text-xs font-medium text-brand-900">{label}</span>}
      {quantity <= MAX_BLOCKS ? (
        <span className="flex flex-wrap gap-[3px]" aria-hidden="true">
          {Array.from({ length: quantity }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-3 w-3 rounded-[3px] border',
                i < out ? (done ? 'border-emerald-500 bg-emerald-500' : 'border-brand-600 bg-brand-600') : 'border-sand-300 bg-surface'
              )}
            />
          ))}
        </span>
      ) : (
        <span className="h-2 w-20 overflow-hidden rounded-full bg-sand-200" aria-hidden="true">
          <span
            className={cn('block h-full rounded-full', done ? 'bg-emerald-500' : 'bg-brand-600')}
            style={{ width: `${Math.min(100, Math.round((out / quantity) * 100))}%` }}
          />
        </span>
      )}
      <span className={cn('whitespace-nowrap text-[11px]', done ? 'text-emerald-700' : 'text-slate-500')}>
        {out}/{quantity}
      </span>
    </div>
  );
}
