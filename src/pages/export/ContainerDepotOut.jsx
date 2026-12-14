import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, PackageCheck, RefreshCw, PackageOpen, Search, Undo2, UserRound, Warehouse } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { StatusPill } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import SearchSelect from '@/components/ui/search-select';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';
import EmptyState from '@/components/ui/empty-state';
import ContainerBlocks from '@/components/ContainerBlocks';
import { useAuth } from '@/context/AuthContext';

const lineLabel = (l) =>
  `Line ${l.no}: ${l.quantity} × ${l.size}${l.containerType}` +
  (l.depotId ? ` – ${l.depotId.name} (${l.outCount}/${l.quantity} out)` : ' – no depot chosen');

const Detail = ({ label, children }) => (
  <div>
    <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-sm font-medium text-slate-800">{children || '—'}</div>
  </div>
);

/**
 * A list of containers. Ticking a box saves at once (onTick); the box spins while its container is being saved.
 */
function ContainerList({ rows, saving, onTick, tickLabel, dateKey, dateLabel, empty, disabled }) {
  return (
    <div className="max-h-[420px] overflow-auto rounded-md border">
      <Table>
        <THead>
          <tr>
            <TH className="w-10"><span className="sr-only">{tickLabel}</span></TH>
            <TH>Container No</TH>
            <TH>Size / Type</TH>
            <TH>{dateLabel}</TH>
          </tr>
        </THead>
        <TBody>
          {rows.map((c) => {
            const busy = saving.has(c._id);
            return (
              <TR key={c._id} className={cn(busy && 'bg-primary/10')}>
                <TD>
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin text-link" aria-label={`Saving ${c.containerNo}`} />
                  ) : (
                    <input type="checkbox" aria-label={`${tickLabel} ${c.containerNo}`} checked={false}
                      onChange={() => onTick(c)} disabled={disabled} className="h-4 w-4 cursor-pointer accent-primary" />
                  )}
                </TD>
                <TD className="font-mono font-semibold">{c.containerNo}</TD>
                <TD>{c.size}{c.containerType}</TD>
                <TD className="whitespace-nowrap">{fmtDate(c[dateKey])}{c.portDoNo ? <span className="block text-xs text-muted-foreground">Port DO {c.portDoNo}</span> : null}</TD>
              </TR>
            );
          })}
          {!rows.length && (
            <tr>
              <td colSpan={4} className="p-0">
                <EmptyState icon={PackageOpen}>{empty}</EmptyState>
              </td>
            </tr>
          )}
        </TBody>
      </Table>
    </div>
  );
}

// Corrugated steel look for the container cards.
const RIBS = {
  backgroundImage:
    'repeating-linear-gradient(90deg, rgba(255,255,255,0.07) 0 3px, transparent 3px 11px), linear-gradient(180deg, #2C3E50, #202F42)',
};

/**
 * Containers out of the depot, drawn as small containers. "Put back" saves at once (onPutBack);
 * the card shows a spinner while its container is being saved.
 */
function ContainerCards({ rows, saving, onPutBack, empty }) {
  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed border-sand-300">
        <EmptyState icon={PackageOpen}>{empty}</EmptyState>
      </div>
    );
  }
  return (
    <div className="grid max-h-[460px] grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3 overflow-auto p-0.5">
      {rows.map((c) => {
        const busy = saving.has(c._id);
        return (
          <div key={c._id} className={cn('relative overflow-hidden rounded-xl text-white shadow-sm ring-1 ring-deep/40', busy && 'opacity-70')} style={RIBS}>
            {/* door end of the container */}
            <span className="absolute inset-y-2 right-2 flex gap-1" aria-hidden="true">
              <span className="w-1 rounded-full bg-white/25" />
              <span className="w-1 rounded-full bg-white/25" />
            </span>
            <div className="space-y-2 p-3 pr-8">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-base font-bold tracking-wide">{c.containerNo}</span>
                <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold">{c.size}{c.containerType}</span>
              </div>
              <div className="text-xs text-ice-100">
                Out {fmtDate(c.outDate)}{c.portDoNo ? ` · Port DO ${c.portDoNo}` : ''}
                {c.sailDate ? <> · Sailed {fmtDate(c.sailDate)}</> : c.portInDate ? <> · Port In {fmtDate(c.portInDate)}</> : null}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1 text-xs text-white/90">
                  <UserRound className="h-3 w-3 shrink-0" />
                  <span className="truncate">Released by {c.outBy?.name || '—'}</span>
                </span>
                {c.portInDate ? (
                  <span className="shrink-0 rounded-md bg-white/15 px-2 py-1 text-xs font-medium" title="At the port: an Admin must undo its Port In before it can be put back">
                    {c.sailDate ? 'Sailed' : 'At port'}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPutBack(c)}
                    disabled={busy}
                    aria-label={`Put back ${c.containerNo}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-xs font-medium hover:bg-white/25 disabled:cursor-wait"
                  >
                    {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Undo2 className="h-3 w-3" />}
                    {busy ? 'Saving…' : 'Put back'}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ContainerDepotOut() {
  const toast = useToast();
  const showError = toast.error;
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const bookingId = params.get('booking') || '';
  const lineParam = params.get('line') || '';

  const [bookings, setBookings] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [outDate, setOutDate] = useState(todayISO);
  const [portDoNo, setPortDoNo] = useState('');
  const [search, setSearch] = useState('');
  // Containers being saved right now. Saves run one after another so quick ticks cannot pass the line's quantity.
  const [saving, setSaving] = useState(new Set());
  const queue = useRef(Promise.resolve());

  // The three pickers: Booking No, DO No and Ref No all point at the same booking.
  useEffect(() => {
    http
      .get('/depot-out/bookings')
      .then((r) => setBookings(r.data.data))
      .catch((err) => showError(apiError(err, 'Could not load the bookings')));
  }, [showError, reloadKey]);
  const pickers = useMemo(() => {
    const make = (key) =>
      bookings.filter((b) => b[key]).map((b) => ({ value: b._id, label: b[key], hint: fmtDate(b.bookingDate) }));
    return { bookingNo: make('bookingNo'), doNo: make('doNo'), refNo: make('refNo') };
  }, [bookings]);

  const choose = (booking, line = '') => {
    const next = {};
    if (booking) next.booking = booking;
    if (booking && line) next.line = line;
    setParams(next);
  };

  // Booking details, the chosen line, and its available and out containers.
  useEffect(() => {
    if (!bookingId) {
      setData(null);
      setLoadError('');
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setLoadError('');
    http
      .get(`/depot-out/${bookingId}`, { params: lineParam ? { line: lineParam } : {} })
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        setPortDoNo(r.data.line?.portDoNo || '');
      })
      .catch((err) => alive && setLoadError(apiError(err, 'Could not load the booking')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [bookingId, lineParam, reloadKey]);

  const booking = data?.booking;
  const line = data?.line;
  const remaining = line ? Math.max(line.quantity - line.outCount, 0) : 0;
  const available = useMemo(() => {
    const q = search.trim().toUpperCase();
    return (data?.available || []).filter((c) => !q || c.containerNo.includes(q));
  }, [data, search]);

  const mark = (id, on) =>
    setSaving((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  /** Moves a container between the two lists and keeps the "out" counts in step, without reloading the page. */
  const moveLocally = (c, toOutList, extra, lineId) => {
    const step = toOutList ? 1 : -1;
    setData((d) => {
      if (!d || d.line?._id !== lineId) return d; // the user has moved on to another booking or line
      const moved = { ...c, ...extra };
      const sortBy = (k) => (a, b) => String(a[k] || '').localeCompare(String(b[k] || '')) || a.containerNo.localeCompare(b.containerNo);
      const available = toOutList ? d.available.filter((x) => x._id !== c._id) : [...d.available, moved].sort(sortBy('inDate'));
      const out = toOutList ? [...d.out, moved].sort(sortBy('outDate')) : d.out.filter((x) => x._id !== c._id);
      const bump = (l) => (l._id === d.line._id ? { ...l, outCount: Math.max(l.outCount + step, 0) } : l);
      return { ...d, available, out, line: bump(d.line), booking: { ...d.booking, lines: d.booking.lines.map(bump) } };
    });
  };

  // Saves wait in a queue and run one at a time. Each keeps the booking, line, Out Date and Port DO No of its tick.
  const enqueue = (job) => {
    queue.current = queue.current.then(job, job);
  };

  const takeOut = (c) => {
    if (!outDate) {
      toast.error('Out Date is required');
      return;
    }
    const goingOut = [...saving].filter((id) => data.available.some((x) => x._id === id)).length;
    if (remaining - goingOut <= 0) {
      toast.error(`This line needs ${line.quantity} container(s) and all of them are out${goingOut ? ' or being taken out' : ''}`);
      return;
    }
    const now = { bookingId, lineId: line._id, outDate, portDoNo: portDoNo.trim() };
    mark(c._id, true);
    enqueue(async () => {
      try {
        await http.post(`/depot-out/${now.bookingId}/out`, {
          lineId: now.lineId, containers: [c._id], outDate: now.outDate, portDoNo: now.portDoNo,
        });
        moveLocally(c, true, { outDate: now.outDate, portDoNo: now.portDoNo, outBy: { name: user?.name } }, now.lineId);
        toast.success(`${c.containerNo} taken out of the depot`);
      } catch (err) {
        toast.error(apiError(err));
        if (err.response?.status === 409) setReloadKey((k) => k + 1);
      } finally {
        mark(c._id, false);
      }
    });
  };

  const putBack = (c) => {
    const now = { bookingId, lineId: line._id };
    mark(c._id, true);
    enqueue(async () => {
      try {
        await http.post(`/depot-out/${now.bookingId}/back`, { containers: [c._id] });
        moveLocally(c, false, { outDate: null, portDoNo: '', outBy: null }, now.lineId);
        toast.success(`${c.containerNo} put back as Available`);
      } catch (err) {
        toast.error(apiError(err));
        if (err.response?.status === 409) setReloadKey((k) => k + 1);
      } finally {
        mark(c._id, false);
      }
    });
  };

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);
  const pod = booking?.portOfDestination?.place;
  const pol = booking?.portOfLoading?.place;

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader title="Container" highlightedText="Depot Out" description="Take containers out of the depot for a booking, or put them back." />

      <SectionCard
        title="Find the booking"
        description="Only bookings whose container lines have a depot are listed."
        icon={Search}
        contentClassName="space-y-4"
      >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label="Booking No" htmlFor="doBooking">
              <SearchSelect id="doBooking" value={bookingId} onChange={(v) => choose(v)} options={pickers.bookingNo}
                placeholder="Type a Booking No…" emptyText="No booking with a depot found" />
            </FormField>
            <FormField label="DO No" htmlFor="doDo">
              <SearchSelect id="doDo" value={bookingId} onChange={(v) => choose(v)} options={pickers.doNo}
                placeholder="Type a DO No…" emptyText="No booking with a depot found" />
            </FormField>
            <FormField label="Ref No" htmlFor="doRef">
              <SearchSelect id="doRef" value={bookingId} onChange={(v) => choose(v)} options={pickers.refNo}
                placeholder="Type a Ref No…" emptyText="No booking with a depot found" />
            </FormField>
          </div>
          {!bookingId && (
            <p className="rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              Choose a Booking No, DO No or Ref No. Only bookings whose container lines have a depot are listed.
            </p>
          )}
          {loading && (
            <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </p>
          )}
          {loadError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{loadError}</p>}
          {booking && !loading && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4 md:grid-cols-4">
                <Detail label="Booking No">{booking.bookingNo}</Detail>
                <Detail label="Booking Date">{fmtDate(booking.bookingDate)}</Detail>
                <Detail label="DO No / Ref No">{booking.doNo} / {booking.refNo}</Detail>
                <Detail label="Status">
                  <StatusPill status={booking.status} />
                </Detail>
                <Detail label="Booking Party">{booking.bookingParty?.partyName}</Detail>
                <Detail label="Port of Loading">{pol && `${pol.name} (${pol.code})`}</Detail>
                <Detail label="Port of Destination">{pod && `${pod.name} (${pod.code})`}</Detail>
                <Detail label="DO Validity">{fmtDate(booking.doValidity)}</Detail>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <FormField label="Container Line" htmlFor="doLine" className="md:col-span-2">
                  <Select id="doLine" value={line?._id || ''} onChange={(e) => choose(bookingId, e.target.value)}>
                    {booking.lines.map((l) => (
                      <option key={l._id} value={l._id} disabled={!l.depotId}>{lineLabel(l)}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField label="Out Date" htmlFor="doOutDate" required>
                  <Input id="doOutDate" type="date" value={outDate} onChange={(e) => setOutDate(e.target.value)} />
                </FormField>
                <FormField label="Port DO No." htmlFor="doPortDo">
                  <Input id="doPortDo" value={portDoNo} onChange={(e) => setPortDoNo(e.target.value)} maxLength={30} />
                </FormField>
              </div>

              {line && (
                <div className="grid grid-cols-2 gap-4 rounded-xl border border-border/60 p-4 md:grid-cols-4">
                  <Detail label="Vessel / Voyage">
                    {line.vessel?.vesselName} {line.voyage && `/ ${line.voyage}`}
                  </Detail>
                  <Detail label="Containers">{line.quantity} × {line.size}{line.containerType} {line.containerStatus}</Detail>
                  <Detail label="Depot">{line.depotId?.name}</Detail>
                  <Detail label="Out so far">
                    <ContainerBlocks quantity={line.quantity} out={line.outCount} className="mt-1" />
                  </Detail>
                  <Detail label="Commodity">{line.commodity}{line.commodityDescription && ` – ${line.commodityDescription}`}</Detail>
                  <Detail label="ETD">{fmtDate(line.etd)}</Detail>
                  <Detail label="Cut Off">{fmtDate(line.cutOffDate)} {line.cutOffTime}</Detail>
                  <Detail label="Line">{line.containerLine}</Detail>
                </div>
              )}
            </div>
          )}
      </SectionCard>

      {booking && line && !loading && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <SectionCard
            title={`Available (${data.available.length})`}
            description={`At ${line.depotId?.name || 'the depot'}. Tick a container to take it out.`}
            icon={Warehouse}
            iconColor="info"
            contentClassName="space-y-3"
            action={
              <div className="flex gap-2">
                <Input aria-label="Search container no" placeholder="Search container no…" value={search}
                  onChange={(e) => setSearch(e.target.value)} className="h-9 w-48" />
                <Button variant="outline" size="icon" onClick={refresh} title="Refresh" aria-label="Refresh">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            }
          >
              <ContainerList rows={available} saving={saving} onTick={takeOut} tickLabel="Take out"
                disabled={!remaining || booking.status === 'Cancelled'}
                dateKey="inDate" dateLabel="In Date"
                empty={`No available ${line.size}${line.containerType} containers at this depot. Add them in Container Master.`} />
              <p className="text-sm text-muted-foreground">
                {booking.status === 'Cancelled'
                  ? 'This booking is cancelled.'
                  : remaining
                    ? `Tick a container to take it out of the depot · this line needs ${remaining} more`
                    : 'This line has all its containers out.'}
              </p>
          </SectionCard>

          <SectionCard
            title={`Depot Out for this line (${data.out.length})`}
            description="Containers already taken out."
            icon={PackageCheck}
            iconColor="success"
            contentClassName="space-y-3"
          >
              <ContainerCards rows={data.out} saving={saving} onPutBack={putBack} empty="No containers out yet." />
              {data.out.length > 0 && (
                <p className="text-sm text-muted-foreground">Click Put back to return a container to the depot as Available.</p>
              )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}
