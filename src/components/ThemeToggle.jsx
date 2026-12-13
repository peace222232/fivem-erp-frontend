import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme } from '@/lib/theme';

/** Sun/moon button in the top bar: switches between the light and dark look. */
export default function ThemeToggle() {
  const theme = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sand-300 bg-surface text-slate-500 transition-colors hover:border-brand-200 hover:text-brand-900"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
