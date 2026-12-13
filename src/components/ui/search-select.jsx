import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const MAX_SHOWN = 100;

/**
 * A dropdown you can type into to filter. options: [{ value, label, hint? }].
 * value is the chosen option's value ('' for none); onChange(value) is called with the new one.
 */
export default function SearchSelect({
  id, value, onChange, options, placeholder = 'Select…', disabled, invalid, className, allowClear = true, emptyText = 'No match',
}) {
  const listId = useId();
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const selected = useMemo(() => options.find((o) => o.value === value), [options, value]);
  const selectedLabel = selected ? selected.label : value ? 'Not in the master list any more' : '';

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? options.filter((o) => `${o.label} ${o.hint || ''}`.toLowerCase().includes(q)) : options;
    return list.slice(0, MAX_SHOWN);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const openList = () => {
    if (disabled) return;
    setQuery('');
    const i = options.findIndex((o) => o.value === value);
    setActive(i >= 0 && i < MAX_SHOWN ? i : 0);
    setOpen(true);
  };

  const choose = (opt) => {
    onChange(opt ? opt.value : '');
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) return openList();
      setActive((a) => Math.min(a + 1, shown.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && shown[active]) {
        e.preventDefault();
        choose(shown[active]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    }
  };

  return (
    <div className={cn('relative', className)}>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        disabled={disabled}
        value={open ? query : selectedLabel}
        placeholder={open && selectedLabel ? selectedLabel : placeholder}
        onFocus={openList}
        onClick={() => !open && openList()}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!open) setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={cn(
          'flex h-9 w-full rounded-lg border border-input bg-surface py-1 pl-3 pr-14 text-sm transition-colors',
          'placeholder:text-muted-foreground/80 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100',
          'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70',
          !open && value && !selected && 'italic text-amber-700',
          invalid && 'border-red-400'
        )}
      />
      <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center gap-1">
        {allowClear && value && !disabled && (
          <button
            type="button"
            tabIndex={-1}
            className="pointer-events-auto rounded p-0.5 text-muted-foreground hover:bg-slate-100 hover:text-slate-700"
            onMouseDown={(e) => {
              e.preventDefault();
              choose(null);
            }}
            aria-label="Clear"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-64 w-full min-w-[16rem] overflow-y-auto overscroll-contain rounded-xl border bg-surface py-1 text-sm shadow-lg"
        >
          {shown.length === 0 && <li className="px-3 py-2 text-muted-foreground">{emptyText}</li>}
          {shown.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              data-index={i}
              role="option"
              aria-selected={o.value === value}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center gap-2 px-3 py-1.5',
                i === active && 'bg-brand-50',
                o.value === value && 'font-medium text-primary'
              )}
            >
              <span className="flex-1 truncate">{o.label}</span>
              {o.hint && <span className="shrink-0 font-mono text-xs text-muted-foreground">{o.hint}</span>}
            </li>
          ))}
          {options.length > MAX_SHOWN && shown.length === MAX_SHOWN && (
            <li className="px-3 py-1.5 text-xs text-muted-foreground">Type to narrow the list…</li>
          )}
        </ul>
      )}
    </div>
  );
}
