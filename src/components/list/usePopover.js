import { useEffect, useRef, useState } from 'react';

/**
 * Open/close state for a small pop-up menu: closes on a click outside it or on Escape.
 * toggle(width) opens it to the left of its button when a panel that wide would run off the right edge.
 */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const [flip, setFlip] = useState(false);
  const ref = useRef(null);

  const toggle = (width) => {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setFlip(r.left + width > window.innerWidth - 12);
    }
    setOpen((o) => !o);
  };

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

  return { open, setOpen, toggle, flip, ref };
}

// The look shared by every filter button in the strip (copied from the reference).
export const FILTER_TRIGGER =
  'flex h-9 items-center gap-2 rounded-md border border-border/50 bg-background px-3 text-xs shadow-xs outline-none transition-colors ' +
  'hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30';

export const POPOVER_PANEL =
  'absolute top-full z-50 mt-1 max-w-[calc(100vw-2rem)] animate-menu-in rounded-md border bg-card p-1 text-card-foreground shadow-md';
