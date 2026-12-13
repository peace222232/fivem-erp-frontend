import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { initialsOf } from '@/lib/utils';
import { titleForPath } from './navigation';
import GlobalSearch from '@/components/GlobalSearch';
import ThemeToggle from '@/components/ThemeToggle';

const today = () =>
  new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export default function Topbar({ onMenu }) {
  const { user } = useAuth();
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur lg:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-xl leading-tight text-brand-900">{titleForPath(pathname)}</h1>
        <div className="hidden text-xs text-slate-500 sm:block">{today()}</div>
      </div>

      <GlobalSearch />
      <ThemeToggle />

      <div className="flex items-center gap-3">
        <div className="hidden text-right leading-tight sm:block">
          <div className="text-sm font-medium text-brand-900">{user?.name}</div>
          <div className="text-xs text-slate-500">{user?.role}</div>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-800 ring-1 ring-brand-100">
          {initialsOf(user?.name)}
        </div>
      </div>
    </header>
  );
}
