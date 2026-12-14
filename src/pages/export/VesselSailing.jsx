import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Anchor, Info, Loader2, MapPin, RefreshCw, Sailboat, Search, Ship, Undo2 } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import { ConfirmDialog } from '@/components/ui/dialog';
import EmptyState from '@/components/ui/empty-state';
import FormField from '@/components/master/FormField';
import TickTable, { CutOff, useTicks } from '@/components/TickTable';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';

const ROUTE = [
  ['icdFrom', 'ICD From'],
  ['pol', 'POL'],
  ['ts1', 'T/S 1'],
  ['ts2', 'T/S 2'],
  ['ts3', 'T/S 3'],
  ['fpod', 'FPOD'],
  ['icdTo', 'ICD To'],
];
const EMPTY = { route: {}, bookings: [], available: [], sailed: [], notPortedIn: 0 };

const bookingLink = (r) => (
  <Link to={`/export/booking-shipment/${r.booking}/view`} onClick={(e) => e.stopPropagation()} className="font-mono text-link hover:underline">
    {r.bookingNo}
  </Link>
);
const mono = (r) => <span className="font-mono font-semibold">{r.containerNo}</span>;
const sizeOf = (r) => `${r.size}${r.containerType}`;

/** Export → Vessel Sailing: choose the vessel and voyage, tick the containers that sailed, press Mark Sailed. */
export default function VesselSailing() {
  const toast = useToast();
  const showError = toast.error;
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [params, setParams] = useSearchParams();
  const vesselId = params.get('vessel') || '';
  const voyage = params.get('voyage') || '';

  const [vessels, setVessels] = useState([]);
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [sailDate, setSailDate] = useState(todayISO);
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const readyTicks = useTicks();
  const sailedTicks = useTicks();
  const { keep: keepReady, clear: clearReady } = readyTicks;
  const { keep: keepSailed, clear: clearSailed } = sailedTicks;

  useEffect(() => {
    http
      .get('/vessel-sailing/vessels')
      .then((r) => setVessels(r.data.data))
      .catch((err) => showError(apiError(err, 'Could not load the vessels')));
  }, [showError, reloadKey]);

  const vessel = vessels.find((v) => v._id === vesselId);
  const vesselOptions = useMemo(
    () => vessels.map((v) => ({ value: v._id, label: v.vesselName, hint: `${v.voyages.length} voyage(s)` })),
    [vessels]
  );

  const choose = (v, voy = '') => {
    const next = {};
    if (v) next.vessel = v;
    if (v && voy) next.voyage = voy;
    setParams(next);
  };
  // A vessel with one voyage: choose it at once.
  useEffect(() => {
    if (vessel && !voyage && vessel.voyages.length === 1) setParams({ vessel: vessel._id, voyage: vessel.voyages[0].voyage }, { replace: true });
  }, [vessel, voyage, setParams]);

  useEffect(() => {
    if (!vesselId || !voyage) {
      setData(EMPTY);
      clearReady();
      clearSailed();
      return undefined;
    }
    let alive = true;
    setLoading(true);
    http
      .get('/vessel-sailing', { params: { vessel: vesselId, voyage } })
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        keepReady(r.data.available);
        keepSailed(r.data.sailed);
      })
      .catch((err) => alive && showError(apiError(err, 'Could not load the containers')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [vesselId, voyage, reloadKey, showError, keepReady, keepSailed, clearReady, clearSailed]);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  const send = async (url, body, ticks, after) => {
    setBusy(true);
    try {
      const { data: res } = await http.post(url, body);
      toast.success(res.message);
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
  const doSail = () => {
    if (!sailDate) return toast.error('Sail Date is required');
    if (sailDate > todayISO()) return toast.error('Sail Date cannot be in the future');
    return send('/vessel-sailing', { vessel: vesselId, voyage, containers: [...readyTicks.ticked], sailDate }, readyTicks);
  };
  const doUndo = () => send('/vessel-sailing/undo', { containers: [...sailedTicks.ticked] }, sailedTicks, () => setConfirmUndo(false));

  const readyCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'bookingNo', label: 'Booking No', render: bookingLink },
    { key: 'pod', label: 'POD' },
    { key: 'portInDate', label: 'Port In Date', render: (r) => fmtDate(r.portInDate), className: 'whitespace-nowrap' },
    { key: 'cutOffDate', label: 'Cut Off', render: (r) => <CutOff date={r.cutOffDate} time={r.cutOffTime} />, className: 'whitespace-nowrap' },
  ];
  const sailedCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'sailDate', label: 'Sail Date', render: (r) => fmtDate(r.sailDate), className: 'whitespace-nowrap' },
    { key: 'bookingNo', label: 'Booking No', render: bookingLink },
    { key: 'pod', label: 'POD' },
    { key: 'sailBy', label: 'By', render: (r) => r.sailBy?.name || '—' },
  ];
  const nReady = readyTicks.ticked.size;
  const nSailed = sailedTicks.ticked.size;
  const chosen = vesselId && voyage;

  return (
    <div className="space-y-6">
      <PageHeader title="Vessel" highlightedText="Sailing" description="Record the day a vessel leaves with the containers ported in for it." />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Vessel Name" htmlFor="vsVessel">
            <SearchSelect id="vsVessel" value={vesselId} onChange={(v) => choose(v)} options={vesselOptions}
              placeholder="Type a vessel…" emptyText="No vessel has containers out" />
          </FormField>
          <FormField label="Voyage" htmlFor="vsVoyage">
            <Select id="vsVoyage" value={voyage} onChange={(e) => choose(vesselId, e.target.value)} disabled={!vessel}>
              <option value="">{vessel ? 'Choose a voyage…' : 'Choose a vessel first'}</option>
              {vessel?.voyages.map((v) => (
                <option key={v.voyage} value={v.voyage}>
                  {v.voyage} – {v.waiting} ready · {v.sailed} sailed{v.notPortedIn ? ` · ${v.notPortedIn} not at port` : ''}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Sail Date" htmlFor="vsDate" required>
            <Input id="vsDate" type="date" value={sailDate} max={todayISO()} onChange={(e) => setSailDate(e.target.value)} />
          </FormField>
          <div>
            <Button variant="outline" onClick={refresh} disabled={loading}>
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Refresh
            </Button>
          </div>
        </div>

        {chosen && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-4 xl:grid-cols-7">
              {ROUTE.map(([key, label]) => (
                <div key={key} className="min-w-0">
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
                  <div className="text-sm font-medium text-slate-800" title={data.route[key] || ''}>{data.route[key] || '—'}</div>
                </div>
              ))}
            </div>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4" /> Route from the bookings on this voyage: {data.bookings.join(', ') || '—'}
            </p>
          </div>
        )}
      </SectionCard>

      {!chosen ? (
        <div className="rounded-xl border border-dashed">
          <EmptyState icon={Ship}>Choose a vessel and voyage. Only vessels with containers out for a booking are listed.</EmptyState>
        </div>
      ) : (
        <>
          {data.notPortedIn > 0 && (
            <p className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm" role="status">
              <Info className="h-4 w-4 shrink-0 text-warning" />
              {data.notPortedIn} container(s) booked on this voyage are not ported in yet. Port them in on{' '}
              <Link to="/export/container-port-in" className="text-link hover:underline">Container Port IN</Link> first.
            </p>
          )}
          <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
            <SectionCard
              title={`Available Containers (${data.available.length})`}
              description="Ported in for this vessel and voyage. Tick the ones that sailed."
              icon={Anchor}
              iconColor="info"
              contentClassName="space-y-3"
              action={
                <Button onClick={doSail} disabled={!nReady || busy}>
                  {busy && nReady ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sailboat className="h-4 w-4" />}
                  Mark Sailed{nReady ? ` ${nReady}` : ''}
                </Button>
              }
            >
              <TickTable label="available to sail" rows={data.available} columns={readyCols} ticks={readyTicks} busy={busy}
                empty={loading ? 'Loading…' : 'No containers at the port for this voyage.'} />
              <p className="text-sm text-muted-foreground">
                Ticked containers get the Sail Date above ({fmtDate(sailDate) || 'not chosen'}). When all of a booking&apos;s containers have sailed, the booking becomes Done.
              </p>
            </SectionCard>

            <SectionCard
              title={`Sailed Containers (${data.sailed.length})`}
              description="Sailed on this vessel and voyage."
              icon={Sailboat}
              iconColor="success"
              contentClassName="space-y-3"
              action={
                isAdmin && (
                  <Button variant="outline" onClick={() => setConfirmUndo(true)} disabled={!nSailed || busy}>
                    <Undo2 className="h-4 w-4" /> Undo{nSailed ? ` ${nSailed}` : ''}
                  </Button>
                )
              }
            >
              <TickTable label="sailed" rows={data.sailed} columns={sailedCols} ticks={sailedTicks} canTick={isAdmin} busy={busy}
                empty={loading ? 'Loading…' : 'Nothing has sailed on this voyage yet.'} />
              <p className="text-sm text-muted-foreground">
                {isAdmin ? 'To fix a mistake, tick containers and press Undo.' : 'Only Admin can undo a sailing.'}
              </p>
            </SectionCard>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmUndo}
        onClose={() => setConfirmUndo(false)}
        onConfirm={doUndo}
        busy={busy}
        title={`Undo sailing for ${nSailed} container(s)?`}
        message="They go back to Available Containers (ported in). A booking that became Done goes back to Pending."
        confirmLabel="Undo sailing"
      />
    </div>
  );
}
