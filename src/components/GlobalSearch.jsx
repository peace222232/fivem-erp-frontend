import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, CalendarCheck, CornerDownLeft, Loader2, Search, Ship, Shuffle, Users } from 'lucide-react';
import { StatusPill } from '@/components/ui/badge';
import http from '@/api/http';
import { cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

/** Turns the server's answer into one list, in groups, each item knowing where it opens. */
function toItems(r) {
  if (!r) return [];
  return [
    ...r.bookings.map((b) => ({
      key: `b${b._id}`, group: 'Bookings', icon: CalendarCheck,
      title: b.bookingNo, mono: true,
      sub: [b.client, b.pol && b.pod ? `${b.pol} → ${b.pod}` : '', fmtDate(b.date)].filter(Boolean).join(' · '),
      status: b.status,
      to: `/export/booking-shipment/${b._id}/view`,
    })),
    ...r.containers.map((c) => ({
      key: `c${c._id}`, group: 'Containers', icon: Box,
      title: c.containerNo, mono: true,
      sub: [c.sizeType, c.status === 'Available' ? `Available${c.depot ? ` at ${c.depot}` : ''}` : `For ${c.bookingNo || 'a booking'}`].join(' · '),
      status: c.status,
      to: !c.bookingId || c.status === 'Available'
        ? `/masters/containers?search=${encodeURIComponent(c.containerNo)}`
        : {
            'Depot Out': `/export/container-depot-out?booking=${c.bookingId}`,
            'Port In': `/export/container-port-in?booking=${c.bookingId}`,
          }[c.status] || `/export/booking-shipment/${c.bookingId}/view`,
    })),
    ...r.clients.map((c) => ({
      key: `p${c._id}`, group: 'Clients', icon: Users,
      title: c.name, sub: c.code,
      to: `/masters/clients?search=${encodeURIComponent(c.name)}`,
    })),
    ...r.vessels.map((v) => ({
      key: `v${v._id}`, group: 'Vessels', icon: Ship,
      title: v.name, sub: v.code,
      to: `/masters/vessels?search=${encodeURIComponent(v.name)}`,
    })),
    ...(r.switchBls || []).map((s) => ({
      key: `s${s._id}`, group: 'Switch BLs', icon: Shuffle,
      title: s.switchBlNo, mono: true,
      sub: [`1st BL ${s.firstBlNo}`, s.bookingNo && `Booking ${s.bookingNo}`, s.blType].filter(Boolean).join(' · '),
      to: `/bill-of-lading/switch-bl/${s._id}`,
    })),
  ];
}

/** The search button in the top bar, and the Ctrl+K search window it opens. */
export default function GlobalSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Ctrl+K (Cmd+K on Mac) opens it from anywhere; Esc closes it.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      setQ('');
      setResult(null);
      setError('');
      setActive(0);
    }
  }, [open]);

  // Search as you type (after a short pause).
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) {
      setResult(null);
      setLoading(false);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      http
        .get('/search', { params: { q: text } })
        .then((r) => {
          if (!alive) return;
          setResult(r.data);
          setError('');
          setActive(0);
        })
        .catch(() => alive && setError('Search is not available right now. Try again.'))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  const items = useMemo(() => toItems(result), [result]);

  const go = (item) => {
    if (!item) return;
    setOpen(false);
    navigate(item.to);
  };

  const onInputKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(items[active]);
    }
  };

  // Keep the highlighted row in view.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const text = q.trim();
  let lastGroup = '';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 items-center gap-2 rounded-md border border-input bg-transparent px-2.5 text-sm text-muted-foreground shadow-xs outline-none transition-[color,box-shadow] hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30 sm:w-64 sm:px-3"
        aria-label="Search bookings, containers, clients and vessels"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden flex-1 text-left sm:inline">Search…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 text-[11px] font-medium text-muted-foreground sm:inline">
          {isMac ? '⌘' : 'Ctrl'} K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[10vh]"
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl overflow-hidden rounded-2xl bg-surface shadow-2xl ring-1 ring-brand-900/10">
            <div className="flex items-center gap-3 border-b border-sand-200 px-4">
              {loading ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-link" /> : <Search className="h-5 w-5 shrink-0 text-slate-400" />}
              <input
                ref={inputRef}
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onInputKey}
                placeholder="Booking No, DO No, container no, client or vessel"
                className="h-14 flex-1 bg-transparent text-base text-brand-900 outline-none placeholder:text-slate-400"
                role="combobox"
                aria-expanded={items.length > 0}
                aria-controls="global-search-results"
                aria-activedescendant={items[active] ? `gs-${items[active].key}` : undefined}
              />
              <kbd className="rounded border border-sand-300 bg-sand-50 px-1.5 text-[11px] text-slate-500">Esc</kbd>
            </div>

            <div ref={listRef} id="global-search-results" role="listbox" className="max-h-[55vh] overflow-y-auto py-2">
              {text.length < 2 && (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  Type at least 2 letters to search bookings, containers, clients and vessels.
                </p>
              )}
              {error && <p className="px-4 py-6 text-center text-sm text-red-600">{error}</p>}
              {text.length >= 2 && !loading && !error && result && !items.length && (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">No matches for “{text}”.</p>
              )}
              {items.map((item, i) => {
                const header = item.group !== lastGroup;
                lastGroup = item.group;
                return (
                  <div key={item.key}>
                    {header && (
                      <div className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{item.group}</div>
                    )}
                    <div
                      id={`gs-${item.key}`}
                      role="option"
                      aria-selected={i === active}
                      data-index={i}
                      onMouseMove={() => setActive(i)}
                      onClick={() => go(item)}
                      className={cn(
                        'mx-2 flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5',
                        i === active ? 'bg-brand-50' : 'hover:bg-sand-50'
                      )}
                    >
                      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', i === active ? 'bg-surface text-link' : 'bg-sand-100 text-slate-500')}>
                        <item.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('block truncate text-sm font-medium text-brand-900', item.mono && 'font-mono')}>{item.title}</span>
                        {item.sub && <span className="block truncate text-xs text-muted-foreground">{item.sub}</span>}
                      </span>
                      {item.status && <StatusPill status={item.status} />}
                      {i === active && <CornerDownLeft className="h-4 w-4 shrink-0 text-brand-400" aria-hidden="true" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-4 border-t border-sand-200 bg-sand-50 px-4 py-2 text-[11px] text-slate-500">
              <span><kbd className="font-sans">↑ ↓</kbd> to move</span>
              <span><kbd className="font-sans">Enter</kbd> to open</span>
              <span><kbd className="font-sans">Esc</kbd> to close</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
