import { cn } from '@/lib/utils';
import { BL_BASE } from '@/lib/bl';

/** "Search B/L | Bill Of Lading" tabs, as on TransVision. onGo lets the form ask before leaving unsaved work. */
export default function BlTabs({ active, onGo, children }) {
  const tab = (key, label, to) => (
    <button
      type="button"
      role="tab"
      aria-selected={active === key}
      onClick={() => active !== key && onGo(to)}
      className={cn(
        '-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors',
        active === key ? 'border-primary text-foreground' : 'border-transparent text-slate-500 hover:text-slate-800'
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b">
      <div role="tablist" className="flex">
        {tab('search', 'Search B/L', BL_BASE)}
        {tab('form', 'Bill Of Lading', `${BL_BASE}/open`)}
      </div>
      <div className="flex flex-wrap items-center gap-2 pb-2">{children}</div>
    </div>
  );
}
