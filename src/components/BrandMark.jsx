import logoUrl from '@/assets/cro-logo.png';
import { cn } from '@/lib/utils';

/**
 * The FIVEM logo with its name. `light` is for dark backgrounds (the login page);
 * `compact` shows only the logo and name, without the line and "SHIPPING AGENCY".
 */
export default function BrandMark({ light = false, compact = false, className }) {
  return (
    <div className={cn('select-none', className)}>
      <div className="flex items-center gap-2.5">
        <img
          src={logoUrl}
          alt=""
          className={cn('h-9 w-9 rounded-lg bg-white object-contain', light ? 'p-1' : 'p-0.5 ring-1 ring-sand-200')}
        />
        <div className="leading-tight">
          <div className={cn('font-display text-lg tracking-[0.18em]', light ? 'text-white' : 'text-brand-900')}>FIVEM</div>
          {compact && (
            <div className={cn('text-[10px] tracking-[0.3em]', light ? 'text-brand-200' : 'text-slate-500')}>SHIPPING</div>
          )}
        </div>
      </div>
      {!compact && (
        <>
          <div className={cn('mt-3 h-0.5 w-40 rounded-full', light ? 'bg-brand-200' : 'bg-gradient-to-r from-brand-400 to-transparent')} />
          <div className={cn('mt-2 text-[10px] tracking-[0.42em]', light ? 'text-brand-200' : 'text-slate-500')}>SHIPPING AGENCY</div>
        </>
      )}
    </div>
  );
}
