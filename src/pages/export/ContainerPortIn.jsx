import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownToLine, Loader2, PackageCheck, RefreshCw, Search, Truck, Undo2 } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import { ConfirmDialog } from '@/components/ui/dialog';
import FormField from '@/components/master/FormField';
import TickTable, { CutOff, useTicks } from '@/components/TickTable';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';

const BOOKING_VIEW = (id) => `/export/booking-shipment/${id}/view`;
const bookingLink = (r) => (
  <Link to={BOOKING_VIEW(r.booking)} onClick={(e) => e.stopPropagation()} className="font-mono text-link hover:underline">{r.bookingNo}</Link>
);
const vesselOf = (r) => (r.vesselName ? <>{r.vesselName}<span className="block text-xs text-muted-foreground">{r.voyage}</span></> : '—');
const sizeOf = (r) => `${r.size}${r.containerType}`;
const mono = (r) => <span className="font-mono font-semibold">{r.containerNo}</span>;

/** Export → Container Port IN: tick containers that reached the port and press Port In. Admin can undo. */
export default function ContainerPortIn() {
  const toast = useToast();
  const showError = toast.error;
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [params, setParams] = useSearchParams();
  const bookingId = params.get('booking') || '';

  const [bookings, setBookings] = useState([]);
  const [lists, setLists] = useState({ waiting: [], portedIn: [] });
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [portInDate, setPortInDate] = useState(todayISO);
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const waitingTicks = useTicks();
  const portedTicks = useTicks();
  const { keep: keepWaiting } = waitingTicks;
  const { keep: keepPorted } = portedTicks;

  // The search box filters on the server a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    http
      .get('/port-in/bookings')
      .then((r) => setBookings(r.data.data))
      .catch((err) => showError(apiError(err, 'Could not load the bookings')));
  }, [showError, reloadKey]);
  const bookingOptions = useMemo(
    () => bookings.map((b) => ({ value: b._id, label: b.bookingNo, hint: `${b.waiting} waiting · ${b.portedIn} at port` })),
    [bookings]
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    http
      .get('/port-in', { params: { booking: bookingId || undefined, search: query || undefined } })
      .then((r) => {
        if (!alive) return;
        setLists(r.data);
        keepWaiting(r.data.waiting);
        keepPorted(r.data.portedIn);
      })
      .catch((err) => alive && showError(apiError(err, 'Could not load the containers')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [bookingId, query, reloadKey, showError, keepWaiting, keepPorted]);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);
  const chooseBooking = (id) => setParams(id ? { booking: id } : {});

  const send = async (url, body, ticks, after) => {
    setBusy(true);
    try {
      const { data } = await http.post(url, body);
      toast.success(data.message);
      ticks.clear();
      after?.();
      refresh();
    } catch (err) {
      toast.error(apiError(err));
      if (err.response?.status === 409) refresh();
    } finally {
      setBusy(false);
    }
  };

  const doPortIn = () => {
    if (!portInDate) return toast.error('Port In Date is required');
    if (portInDate > todayISO()) return toast.error('Port In Date cannot be in the future');
    return send('/port-in', { containers: [...waitingTicks.ticked], portInDate }, waitingTicks);
  };
  const doUndo = () => send('/port-in/undo', { containers: [...portedTicks.ticked] }, portedTicks, () => setConfirmUndo(false));

  const waitingCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'vesselName', label: 'Vessel / Voyage', render: vesselOf },
    { key: 'bookingNo', label: 'Booking No', render: bookingLink },
    { key: 'outDate', label: 'Out Date', render: (r) => fmtDate(r.outDate), className: 'whitespace-nowrap' },
    { key: 'cutOffDate', label: 'Cut Off', render: (r) => <CutOff date={r.cutOffDate} time={r.cutOffTime} />, className: 'whitespace-nowrap' },
  ];
  const portedCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'portInDate', label: 'Port In Date', render: (r) => fmtDate(r.portInDate), className: 'whitespace-nowrap' },
    { key: 'bookingNo', label: 'Booking No', render: bookingLink },
    { key: 'vesselName', label: 'Vessel / Voyage', render: vesselOf },
    { key: 'portInBy', label: 'By', render: (r) => r.portInBy?.name || '—' },
  ];
  const nWaiting = waitingTicks.ticked.size;
  const nPorted = portedTicks.ticked.size;

  return (
    <div className="space-y-6">
      <PageHeader title="Container" highlightedText="Port IN" description="Record the day containers taken out of the depot reach the port." />

      <SectionCard title="Find containers" icon={Search} contentClassName="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Container No" htmlFor="piSearch">
          <Input id="piSearch" placeholder="Search for Container No…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </FormField>
        <FormField label="Booking No" htmlFor="piBooking">
          <SearchSelect id="piBooking" value={bookingId} onChange={chooseBooking} options={bookingOptions}
            placeholder="All bookings" emptyText="No booking with containers out" />
        </FormField>
        <FormField label="Port In Date" htmlFor="piDate" required>
          <Input id="piDate" type="date" value={portInDate} max={todayISO()} onChange={(e) => setPortInDate(e.target.value)} />
        </FormField>
        <div className="flex gap-2">
          <Button variant="outline" onClick={refresh} disabled={loading}>
            <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Refresh
          </Button>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
        <SectionCard
          title={`Waiting for Port In (${lists.waiting.length})`}
          description="Out of the depot, not at the port yet. Tick the ones that reached the port."
          icon={Truck}
          iconColor="info"
          contentClassName="space-y-3"
          action={
            <Button onClick={doPortIn} disabled={!nWaiting || busy}>
              {busy && nWaiting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowDownToLine className="h-4 w-4" />}
              Port In{nWaiting ? ` ${nWaiting}` : ''}
            </Button>
          }
        >
          <TickTable label="waiting for Port In" rows={lists.waiting} columns={waitingCols} ticks={waitingTicks} busy={busy}
            empty={loading ? 'Loading…' : 'No containers waiting. Containers appear here after Container Depot Out.'} />
          <p className="text-sm text-muted-foreground">
            Ticked containers get the Port In Date above ({fmtDate(portInDate) || 'not chosen'}).
          </p>
        </SectionCard>

        <SectionCard
          title={`Ported In (${lists.portedIn.length})`}
          description="At the port, waiting for the vessel. They move to Vessel Sailing."
          icon={PackageCheck}
          iconColor="success"
          contentClassName="space-y-3"
          action={
            isAdmin && (
              <Button variant="outline" onClick={() => setConfirmUndo(true)} disabled={!nPorted || busy}>
                <Undo2 className="h-4 w-4" /> Undo{nPorted ? ` ${nPorted}` : ''}
              </Button>
            )
          }
        >
          <TickTable label="ported in" rows={lists.portedIn} columns={portedCols} ticks={portedTicks} canTick={isAdmin} busy={busy}
            empty={loading ? 'Loading…' : 'No containers at the port.'} />
          <p className="text-sm text-muted-foreground">
            {isAdmin ? 'To fix a mistake, tick containers and press Undo.' : 'Only Admin can undo a Port In.'}{' '}
            Sailed containers are on <Link to="/export/vessel-sailing" className="text-link hover:underline">Vessel Sailing</Link>.
          </p>
        </SectionCard>
      </div>
      {lists.limit && (lists.waiting.length >= lists.limit || lists.portedIn.length >= lists.limit) && (
        <p className="text-sm text-muted-foreground">Showing the first {lists.limit}. Choose a booking or search to see the rest.</p>
      )}

      <ConfirmDialog
        open={confirmUndo}
        onClose={() => setConfirmUndo(false)}
        onConfirm={doUndo}
        busy={busy}
        title={`Undo Port In for ${nPorted} container(s)?`}
        message="They go back to Waiting for Port In, and their Port In Date is cleared."
        confirmLabel="Undo Port In"
      />
    </div>
  );
}
