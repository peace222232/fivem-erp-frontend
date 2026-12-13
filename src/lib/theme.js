import { useSyncExternalStore } from 'react';

// Light or dark look, remembered on this computer. index.html applies it before the page draws,
// so there is no white flash when dark mode is on.
const KEY = 'fivem_theme';
const EVENT = 'fivem-theme-change';

export const getTheme = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

export function setTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private browsing: the choice lasts until the tab closes */
  }
  window.dispatchEvent(new Event(EVENT));
}

const subscribe = (cb) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};

/** The current look ('light' or 'dark'); re-renders when it changes. */
export const useTheme = () => useSyncExternalStore(subscribe, getTheme);
