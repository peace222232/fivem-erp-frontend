import { cn } from '@/lib/utils';

/** Small on/off switch (gold when on), as in the reference's column menu. */
export function Switch({ checked, onChange, id, className, ...props }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[1.15rem] w-8 shrink-0 items-center rounded-full border border-transparent shadow-xs outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
        checked ? 'bg-primary' : 'bg-input dark:bg-input/80',
        className
      )}
      {...props}
    >
      <span
        className={cn(
          'pointer-events-none block h-4 w-4 rounded-full bg-background shadow-sm ring-0 transition-transform dark:bg-foreground',
          checked ? 'translate-x-[calc(100%-2px)] dark:bg-primary-foreground' : 'translate-x-0'
        )}
      />
    </button>
  );
}
