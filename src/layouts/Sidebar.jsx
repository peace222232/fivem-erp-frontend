import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, LogOut, X } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import logoUrl from '@/assets/cro-logo.png';
import http from '@/api/http';
import { useAuth } from '@/context/AuthContext';
import { cn, initialsOf } from '@/lib/utils';
import { NAV } from './navigation';

// Sidebar in the style of the reference CRM: wide, gold active row with a bar and a glowing icon,
// a light that sweeps across a row on hover, a soft gold glow that follows the mouse, count bubbles,
// and a user card at the bottom. `collapsed` (large screens only) shrinks it to icons.

const SHINE = { backgroundImage: 'linear-gradient(90deg, transparent, rgb(var(--c-brand-400) / 0.15), transparent)' };

function NavItem({ to, icon: Icon, label, badge, active, collapsed, sub, delay, onNavigate }) {
  return (
    <div className="relative animate-nav-in" style={{ animationDelay: `${delay}s` }}>
      {active && (
        <span
          className="absolute left-0 top-1/2 z-10 h-8 w-1 -translate-y-1/2 rounded-r-full bg-primary shadow-lg shadow-primary/50 transition-all duration-300"
          aria-hidden="true"
        />
      )}
      <NavLink
        to={to}
        onClick={onNavigate}
        title={collapsed ? label : undefined}
        className={cn(
          'group relative flex items-center gap-3 overflow-hidden rounded-xl text-sm font-medium transition-all duration-300',
          sub ? 'px-3 py-2.5' : 'px-4 py-3.5',
          active
            ? 'bg-primary/15 text-foreground shadow-lg shadow-primary/10'
            : 'text-foreground/70 hover:bg-sand-50 hover:text-foreground dark:hover:bg-card',
          collapsed && 'lg:justify-center lg:px-3'
        )}
      >
        {!active && (
          <span className="absolute inset-0 bg-primary/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
        )}
        <span className="relative transition-transform duration-300 group-hover:scale-110">
          <Icon className={cn('relative z-10 h-5 w-5 shrink-0 transition-all duration-300', active && 'text-primary')} />
          {active && <span className="absolute inset-0 animate-pulse-glow rounded-full bg-primary/30 blur-md" aria-hidden="true" />}
          {badge > 0 && collapsed && (
            <span className="absolute -right-1 -top-1 z-10 hidden h-2.5 w-2.5 rounded-full bg-destructive lg:block" aria-hidden="true" />
          )}
        </span>
        <span className={cn('relative flex-1 truncate', collapsed && 'lg:hidden')}>{label}</span>
        {badge > 0 && (
          <span
            className={cn(
              'relative flex h-5 min-w-5 animate-pulse-glow items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground shadow-lg shadow-destructive/30',
              collapsed && 'lg:hidden'
            )}
            title={`${badge} pending`}
          >
            {badge}
          </span>
        )}
        <ChevronRight
          className={cn(
            'hidden h-4 w-4 shrink-0 translate-x-1 text-muted-foreground transition-transform duration-300 group-hover:block',
            collapsed && 'lg:hidden'
          )}
          aria-hidden="true"
        />
        <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:animate-shimmer" style={SHINE} aria-hidden="true" />
      </NavLink>
    </div>
  );
}

export default function Sidebar({ open, collapsed, onClose, onExpand }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const asideRef = useRef(null);
  const [pending, setPending] = useState(0);
  // Groups (Masters, Export…) start open when the current page is inside them.
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(NAV.filter((n) => n.children).map((n) => [n.label, pathname.startsWith(n.base)]))
  );

  // Soft gold glow that follows the mouse (set as CSS variables, so moving the mouse does not re-render).
  useEffect(() => {
    const onMove = (e) => {
      asideRef.current?.style.setProperty('--mx', `${e.clientX}px`);
      asideRef.current?.style.setProperty('--my', `${e.clientY}px`);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  // Number of pending bookings for the bubble next to Booking Shipment; refreshed when the page changes.
  useEffect(() => {
    let live = true;
    http
      .get('/bookings', { params: { limit: 1 } })
      .then(({ data }) => live && setPending(data.statusCounts?.Pending || 0))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [pathname]);

  const badgeFor = (to) => (to === '/export/booking-shipment' ? pending : 0);

  const onGroup = (label) => {
    if (collapsed) {
      // Folded: open the sidebar with this group showing.
      onExpand?.();
      setOpenGroups((g) => ({ ...g, [label]: true }));
    } else {
      setOpenGroups((g) => ({ ...g, [label]: !g[label] }));
    }
  };

  const onNavigate = () => {
    if (window.innerWidth < 1024) onClose?.();
  };

  let row = 0;

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-md transition-all duration-300 lg:hidden" onClick={onClose} aria-hidden="true" />
      )}

      <aside
        ref={asideRef}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col overflow-hidden border-r bg-background shadow-2xl transition-[width,transform] duration-500 ease-out lg:static lg:z-auto lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'lg:w-20' : 'lg:w-72'
        )}
      >
        {/* Gold glow that follows the mouse */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-500"
          style={{ background: 'radial-gradient(600px circle at var(--mx, -1000px) var(--my, -1000px), hsl(var(--primary)), transparent 40%)' }}
          aria-hidden="true"
        />

        {/* Logo */}
        <div className={cn('relative flex h-20 shrink-0 items-center justify-between border-b px-6 backdrop-blur-sm', collapsed && 'lg:justify-center lg:px-3')}>
          <div className={cn('group relative', collapsed && 'lg:hidden')}>
            <div className="absolute -inset-1 rounded-lg bg-primary/20 opacity-0 blur transition-opacity duration-500 group-hover:opacity-100" aria-hidden="true" />
            <BrandMark compact className="relative" />
          </div>
          {collapsed && (
            <div className="relative hidden lg:block">
              <div className="absolute inset-0 animate-pulse-glow rounded-lg bg-primary/30 blur-md" aria-hidden="true" />
              <img src={logoUrl} alt="FIVEM" className="relative h-10 w-10 rounded-lg bg-white object-contain p-0.5" />
            </div>
          )}
          <button
            type="button"
            className="rounded-lg p-2 text-foreground/70 transition-all duration-300 hover:rotate-90 hover:bg-sand-50 hover:text-foreground lg:hidden"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Menu */}
        <nav className={cn('relative flex-1 space-y-2 overflow-y-auto p-4', collapsed && 'lg:px-3')}>
          {NAV.filter((n) => !n.roles || n.roles.includes(user?.role)).map((item) => {
            if (!item.children) {
              return (
                <NavItem
                  key={item.to}
                  {...item}
                  active={pathname.startsWith(item.to)}
                  collapsed={collapsed}
                  delay={row++ * 0.05}
                  onNavigate={onNavigate}
                />
              );
            }
            const inside = pathname.startsWith(item.base);
            const isOpen = Boolean(openGroups[item.label]);
            const groupBadge = item.children.reduce((s, c) => s + badgeFor(c.to), 0);
            // The group row looks selected when its open page is hidden: group closed (any screen),
            // or sidebar folded (large screens only; the phone menu never folds).
            const activeAll = inside && !isOpen;
            const activeLg = inside && isOpen && collapsed;
            const delay = row++ * 0.05;
            return (
              <div key={item.label} className="space-y-2">
                <div className="relative animate-nav-in" style={{ animationDelay: `${delay}s` }}>
                  {(activeAll || activeLg) && (
                    <span
                      className={cn('absolute left-0 top-1/2 z-10 h-8 w-1 -translate-y-1/2 rounded-r-full bg-primary shadow-lg shadow-primary/50', activeLg && 'hidden lg:block')}
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onGroup(item.label)}
                    title={collapsed ? item.label : undefined}
                    aria-expanded={isOpen}
                    className={cn(
                      'group relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-4 py-3.5 text-sm font-medium transition-all duration-300',
                      activeAll
                        ? 'bg-primary/15 text-foreground shadow-lg shadow-primary/10'
                        : cn(
                            'hover:bg-sand-50 hover:text-foreground dark:hover:bg-card',
                            inside ? 'text-foreground' : 'text-foreground/70',
                            activeLg && 'lg:bg-primary/15 lg:shadow-lg lg:shadow-primary/10'
                          ),
                      collapsed && 'lg:justify-center lg:px-3'
                    )}
                  >
                    <span className="relative transition-transform duration-300 group-hover:scale-110">
                      <item.icon className={cn('relative z-10 h-5 w-5 shrink-0', inside && 'text-primary')} />
                      {groupBadge > 0 && (collapsed || !isOpen) && (
                        <span className={cn('absolute -right-1 -top-1 z-10 h-2.5 w-2.5 rounded-full bg-destructive', isOpen && 'hidden lg:block')} aria-hidden="true" />
                      )}
                    </span>
                    <span className={cn('relative flex-1 truncate text-left', collapsed && 'lg:hidden')}>{item.label}</span>
                    <ChevronDown
                      className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300', isOpen && 'rotate-180', collapsed && 'lg:hidden')}
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:animate-shimmer" style={SHINE} aria-hidden="true" />
                  </button>
                </div>
                {isOpen && (
                  <div className={cn('ml-4 space-y-1 border-l pl-2', collapsed && 'lg:hidden')}>
                    {item.children.map((c) => (
                      <NavItem
                        key={c.to}
                        {...c}
                        sub
                        badge={badgeFor(c.to)}
                        active={pathname.startsWith(c.to)}
                        collapsed={false}
                        delay={row++ * 0.05}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User card */}
        <div className="relative shrink-0 border-t p-4">
          <div
            className={cn(
              'group relative flex items-center gap-3 rounded-xl bg-sand-50/50 p-3 transition-all duration-300 hover:bg-sand-50 dark:bg-card/50 dark:hover:bg-card',
              collapsed && 'lg:justify-center lg:p-2'
            )}
            title={collapsed ? user?.name : undefined}
          >
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-full bg-primary/40 opacity-60 blur-md transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground shadow-lg ring-2 ring-primary/20">
                {initialsOf(user?.name)}
              </div>
            </div>
            <div className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
              <p className="truncate text-sm font-semibold text-foreground">{user?.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email || user?.role}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login', { replace: true });
              }}
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-all duration-300 hover:bg-destructive/10 hover:text-destructive',
                collapsed && 'lg:hidden'
              )}
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
