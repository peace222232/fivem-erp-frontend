import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ChevronLeft, ChevronRight, LogOut, MapPin, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { cn, initialsOf } from '@/lib/utils';
import { titleForPath } from './navigation';
import GlobalSearch from '@/components/GlobalSearch';
import ThemeToggle from '@/components/ThemeToggle';

// Each branch its own colour.
const BRANCH_TONE = {
  DXB: 'bg-amber-100 text-amber-900 ring-amber-300 dark:bg-amber-500/15 dark:text-amber-800 dark:ring-amber-500/40',
  BND: 'bg-emerald-100 text-emerald-900 ring-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-800 dark:ring-emerald-500/40',
  MUN: 'bg-violet-100 text-violet-900 ring-violet-300 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-500/40',
};
const DEFAULT_TONE = 'bg-sky-100 text-sky-900 ring-sky-300 dark:bg-sky-500/15 dark:text-sky-200 dark:ring-sky-500/40';

/**
 * Which branch this tab works in, always visible (so nobody enters a Dubai booking while in Mumbai), and
 * Change Branch for people who may enter more than one (like TransVision's Change Location).
 */
function BranchSwitch() {
  const { user, branch } = useAuth();
  const navigate = useNavigate();
  if (!branch) return null;
  const canChange = (user?.branches?.length || 0) > 1;
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={cn(
          'flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wider ring-1',
          BRANCH_TONE[branch.code] || DEFAULT_TONE
        )}
        title={`You are working in ${branch.name}`}
      >
        <MapPin className="h-3.5 w-3.5" />
        {branch.name}
      </span>
      {canChange && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs"
          onClick={() => navigate('/select-branch')}
          title="Change Branch"
          aria-label="Change Branch"
        >
          <ArrowLeftRight className="h-4 w-4 sm:mr-1" />
          <span className="hidden md:inline">Change Branch</span>
        </Button>
      )}
    </div>
  );
}

/** Name, role and initials; opens a small menu with the account details and Log out (as in the reference). */
function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        className="relative h-10 gap-2 px-2 hover:bg-primary/10 dark:hover:bg-primary/10"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {initialsOf(user?.name)}
        </span>
        <span className="hidden flex-col items-start text-sm leading-tight sm:flex">
          <span className="font-medium text-foreground">{user?.name}</span>
          <span className="text-xs capitalize text-muted-foreground">{user?.role}</span>
        </span>
      </Button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 w-56 origin-top-right animate-menu-in overflow-hidden rounded-md border bg-card p-1 text-card-foreground shadow-md"
        >
          <div className="px-2 py-1.5 text-sm font-semibold">My Account</div>
          <div className="px-2 pb-1.5 text-xs text-muted-foreground">
            <div className="truncate">{user?.name}</div>
            {user?.email && <div className="truncate">{user.email}</div>}
          </div>
          <div className="-mx-1 my-1 h-px bg-border" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout();
              navigate('/login', { replace: true });
            }}
            className="flex w-full items-center rounded-sm px-2 py-1.5 text-sm text-destructive outline-none transition-colors hover:bg-muted focus-visible:bg-muted"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Topbar({ onMenu, collapsed, onToggleCollapse }) {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" onClick={onMenu} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden shrink-0 lg:flex"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Open the side menu' : 'Fold the side menu'}
            title={collapsed ? 'Open the side menu' : 'Fold the side menu'}
          >
            {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </Button>
          <h2 className="hidden truncate text-lg font-semibold text-foreground sm:block">{titleForPath(pathname)}</h2>
        </div>

        <div className={cn('flex shrink-0 items-center gap-2 sm:gap-4')}>
          <BranchSwitch />
          <GlobalSearch />
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
