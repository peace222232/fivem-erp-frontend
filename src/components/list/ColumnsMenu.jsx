import { Columns3 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { FILTER_TRIGGER, POPOVER_PANEL, usePopover } from './usePopover';

/** "Columns" button with an on/off switch per column and a Select All switch (as in the reference). */
export default function ColumnsMenu({ labels, visible, onChange }) {
  const { open, toggle, flip, ref } = usePopover();
  const keys = Object.keys(labels);
  const allOn = keys.every((k) => visible[k]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => toggle(220)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(FILTER_TRIGGER, 'font-medium')}
      >
        <Columns3 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Columns</span>
      </button>

      {open && (
        <div role="menu" className={cn(POPOVER_PANEL, 'w-[220px]', flip ? 'right-0' : 'left-0')}>
          <div className="px-2 py-1.5 text-sm font-semibold">Toggle Columns</div>
          <div className="-mx-1 my-1 h-px bg-border" />
          <label htmlFor="col-all" className="flex cursor-pointer items-center justify-between rounded-sm px-2 py-1.5 hover:bg-muted/50">
            <span className="text-xs font-bold">Select All</span>
            <Switch
              id="col-all"
              checked={allOn}
              onChange={(on) => onChange(Object.fromEntries(keys.map((k) => [k, on])))}
              aria-label="Show all columns"
            />
          </label>
          <div className="-mx-1 my-1 h-px bg-border" />
          {keys.map((k) => (
            <label key={k} htmlFor={`col-${k}`} className="flex cursor-pointer items-center justify-between rounded-sm px-2 py-1.5 hover:bg-muted/50">
              <span className="text-xs">{labels[k]}</span>
              <Switch id={`col-${k}`} checked={visible[k]} onChange={(on) => onChange({ ...visible, [k]: on })} aria-label={`Show ${labels[k]}`} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
