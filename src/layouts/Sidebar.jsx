import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Anchor } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV } from './navigation';

const linkClass = ({ isActive }) =>
  cn(
    'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
    isActive ? 'bg-sky-500/15 font-medium text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
  );

export default function Sidebar({ open, onNavigate }) {
  const { pathname } = useLocation();
  // Groups (Masters, Export…) start open when the current page is inside them.
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(NAV.filter((n) => n.children).map((n) => [n.label, pathname.startsWith(n.base)]))
  );
  const toggle = (label) => setOpenGroups((g) => ({ ...g, [label]: !g[label] }));

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 text-white transition-transform lg:static lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full'
      )}
    >
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-sky-500">
          <Anchor className="h-5 w-5 text-white" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-wide">FIVEM SHIPPING</div>
          <div className="text-[11px] text-slate-400">NVOCC ERP</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV.map((item) =>
          item.children ? (
            <div key={item.label}>
              <button
                type="button"
                onClick={() => toggle(item.label)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white',
                  pathname.startsWith(item.base) && 'text-white'
                )}
                aria-expanded={Boolean(openGroups[item.label])}
              >
                <item.icon className="h-4 w-4" />
                <span className="flex-1 text-left">{item.label}</span>
                <ChevronDown className={cn('h-4 w-4 transition-transform', openGroups[item.label] && 'rotate-180')} />
              </button>
              {openGroups[item.label] && (
                <div className="ml-4 mt-1 space-y-1 border-l border-white/10 pl-3">
                  {item.children.map((c) => (
                    <NavLink key={c.to} to={c.to} className={linkClass} onClick={onNavigate}>
                      <c.icon className="h-4 w-4" />
                      {c.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <NavLink key={item.to} to={item.to} className={linkClass} onClick={onNavigate}>
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          )
        )}
      </nav>

      <div className="border-t border-white/10 px-5 py-3 text-[11px] text-slate-500">
        © {new Date().getFullYear()} FIVEM SHIPPING
      </div>
    </aside>
  );
}
