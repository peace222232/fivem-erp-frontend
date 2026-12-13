import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import { useAuth } from '@/context/AuthContext';
import { cn, initialsOf } from '@/lib/utils';
import { NAV } from './navigation';

const linkClass = ({ isActive }) =>
  cn(
    'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
    isActive
      ? 'bg-surface font-medium text-brand-900 shadow-[0_1px_2px_rgba(12,45,72,0.06)] before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-600 [&>svg]:text-link'
      : 'text-slate-600 hover:bg-surface/60 hover:text-brand-900'
  );

export default function Sidebar({ open, onNavigate }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Groups (Masters, Export…) start open when the current page is inside them.
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(NAV.filter((n) => n.children).map((n) => [n.label, pathname.startsWith(n.base)]))
  );
  const toggle = (label) => setOpenGroups((g) => ({ ...g, [label]: !g[label] }));

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r bg-sand-100 transition-transform lg:static lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full'
      )}
    >
      <div className="px-5 pb-4 pt-5">
        <BrandMark compact />
        <div className="mt-4 h-px bg-gradient-to-r from-brand-200 via-sand-300 to-transparent" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
        {NAV.map((item) =>
          item.children ? (
            <div key={item.label}>
              <button
                type="button"
                onClick={() => toggle(item.label)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-surface/60 hover:text-brand-900',
                  pathname.startsWith(item.base) && 'font-medium text-brand-900'
                )}
                aria-expanded={Boolean(openGroups[item.label])}
              >
                <item.icon className="h-4 w-4" />
                <span className="flex-1 text-left">{item.label}</span>
                <ChevronDown className={cn('h-4 w-4 transition-transform', openGroups[item.label] && 'rotate-180')} />
              </button>
              {openGroups[item.label] && (
                <div className="ml-5 mt-1 space-y-1 border-l border-sand-300 pl-2">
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

      <div className="p-3">
        <div className="flex items-center gap-3 rounded-xl bg-surface p-3 shadow-[0_1px_2px_rgba(12,45,72,0.06)]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-800 ring-1 ring-brand-100">
            {initialsOf(user?.name)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-medium text-brand-900">{user?.name}</div>
            <div className="truncate text-xs text-slate-500">{user?.role}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-sand-100 hover:text-brand-900"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
