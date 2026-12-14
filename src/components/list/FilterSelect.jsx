import { useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FILTER_TRIGGER, POPOVER_PANEL, usePopover } from './usePopover';

/**
 * A filter dropdown in the reference's style: icon + current choice; the first option is "All …".
 * options: [{ value, label, hint?, count? }]. value '' means "All". Long lists get a search box.
 */
export default function FilterSelect({ icon: Icon, label, allLabel, value, onChange, options, className }) {
  const { open, setOpen, toggle: togglePanel, flip, ref } = usePopover();
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);
  const searchable = options.length > 8;

  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => `${o.label} ${o.hint || ''}`.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const toggle = () => {
    setQuery('');
    togglePanel(256);
    if (searchable) setTimeout(() => searchRef.current?.focus(), 0);
  };
  const choose = (v) => {
    onChange(v);
    setOpen(false);
  };

  const item = (v, text, extra) => (
    <button
      key={v || '__all'}
      type="button"
      role="option"
      aria-selected={value === v}
      onClick={() => choose(v)}
      className={cn(
        'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-muted focus-visible:bg-muted',
        value === v && 'font-medium'
      )}
    >
      <span className="min-w-0 flex-1 truncate">{text}</span>
      {extra}
      <Check className={cn('h-4 w-4 shrink-0 text-brand-800 dark:text-primary', value === v ? 'opacity-100' : 'opacity-0')} />
    </button>
  );

  return (
    <div className={cn('relative w-[calc(50%-0.25rem)] sm:w-[150px]', className)} ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected ? selected.label : allLabel}`}
        className={cn(FILTER_TRIGGER, 'w-full justify-between', value && 'border-primary/50 font-medium text-foreground')}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className={cn('truncate', !selected && 'text-muted-foreground')}>{selected ? selected.label : label}</span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
      </button>

      {open && (
        <div className={cn(POPOVER_PANEL, 'w-64', flip ? 'right-0' : 'left-0')}>
          {searchable && (
            <div className="relative mb-1 border-b p-1 pb-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-muted-foreground" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Find ${label.toLowerCase()}…`}
                aria-label={`Find ${label.toLowerCase()}`}
                className="h-8 w-full rounded-md border border-input bg-transparent pl-7 pr-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
            </div>
          )}
          <div role="listbox" aria-label={label} className="max-h-72 overflow-y-auto">
            {!query && item('', allLabel)}
            {shown.map((o) =>
              item(
                o.value,
                o.hint ? <>{o.label} <span className="text-xs text-muted-foreground">{o.hint}</span></> : o.label,
                o.count != null && <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{o.count}</span>
              )
            )}
            {shown.length === 0 && <div className="px-2 py-3 text-center text-sm text-muted-foreground">No match</div>}
          </div>
        </div>
      )}
    </div>
  );
}
