import { useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FILTER_TRIGGER, POPOVER_PANEL, usePopover } from './usePopover';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-01' → '01 Dec' (or '01 Dec 2026' with the year). */
const short = (v, year) => {
  const [y, m, d] = v.split('-');
  return `${d} ${MONTHS[Number(m) - 1]}${year ? ` ${y}` : ''}`;
};

/**
 * "Select Date" button that opens a small box with From and To, like the reference's date filter.
 * The choice only applies when Apply is pressed. To Date is optional.
 */
export default function DateRangeFilter({ from, to, onApply }) {
  const { open, setOpen, toggle: togglePanel, flip, ref } = usePopover();
  const [tmpFrom, setTmpFrom] = useState(from);
  const [tmpTo, setTmpTo] = useState(to);
  const wrong = tmpFrom && tmpTo && tmpTo < tmpFrom;

  const toggle = () => {
    setTmpFrom(from);
    setTmpTo(to);
    togglePanel(290);
  };
  const apply = () => {
    onApply(tmpFrom, tmpTo);
    setOpen(false);
  };
  const clear = () => {
    setTmpFrom('');
    setTmpTo('');
    onApply('', '');
    setOpen(false);
  };

  let text = <span className="truncate text-muted-foreground">Select Date</span>;
  if (from && to) text = <span className="truncate font-medium">{short(from)} – {short(to)}</span>;
  else if (from) text = <span className="truncate font-medium">From {short(from, true)}</span>;
  else if (to) text = <span className="truncate font-medium">Until {short(to, true)}</span>;

  return (
    <div className="relative w-[calc(50%-0.25rem)] sm:w-[170px]" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Filter by booking date"
        className={cn(FILTER_TRIGGER, 'w-full', (from || to) && 'border-primary/50 text-foreground')}
      >
        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        {text}
      </button>

      {open && (
        <div role="dialog" aria-label="Filter by booking date" className={cn(POPOVER_PANEL, 'w-[290px] p-4', flip ? 'right-0' : 'left-0')}>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold">Filter by Date</span>
            {(from || to) && (
              <Button variant="ghost" size="sm" onClick={clear} className="h-7 px-2 text-xs hover:bg-destructive/10 hover:text-destructive">
                <X className="h-3 w-3" /> Clear
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-muted-foreground">From Date</span>
              <Input type="date" value={tmpFrom} onChange={(e) => setTmpFrom(e.target.value)} max={tmpTo || undefined} className="px-2 text-xs md:text-xs" />
            </label>
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-muted-foreground">
                To Date <span className="text-[10px] opacity-60">(Optional)</span>
              </span>
              <Input type="date" value={tmpTo} onChange={(e) => setTmpTo(e.target.value)} min={tmpFrom || undefined} className="px-2 text-xs md:text-xs" />
            </label>
          </div>
          {wrong && <p className="mt-2 text-xs text-destructive">To Date is before From Date.</p>}
          <div className="mt-4 flex items-center justify-end gap-2 border-t pt-4">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} className="h-8 px-3 text-xs">Cancel</Button>
            <Button size="sm" onClick={apply} disabled={wrong || (tmpFrom === from && tmpTo === to)} className="h-8 px-4 text-xs">Apply</Button>
          </div>
        </div>
      )}
    </div>
  );
}
