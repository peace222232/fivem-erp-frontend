import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Anchor, Loader2, RefreshCw, Sailboat, Search, Ship, Undo2 } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import { ConfirmDialog } from '@/components/ui/dialog';
import EmptyState from '@/components/ui/empty-state';
import FormField from '@/components/master/FormField';
import TickTable, { useTicks } from '@/components/TickTable';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';
import { BookingNo, RouteBoxes, mono, sizeOf } from './tsShared';

const EMPTY = { route: {}, bookings: [], waiting: [], sailed: [], suggestPod: null };
const NEXT = { nextVessel: '', nextVoyage: '', operator: '', destAgent: '', pod: '' };

/**
 * Transhipment → T/S Vessel Sailing: containers that arrived here, loaded on the next vessel.
 * Choose the vessel they arrived on, fill in the next vessel and POD, tick the containers, press Mark Sailed.
 */
export default function TsVesselSailing() {
  const toast = useToast();
  const showError = toast.error;
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [params, setParams] = useSearchParams();
  const vesselId = params.get('vessel') || '';
  const voyage = params.get('voyage') || '';

  const [vessels, setVessels] = useState([]);
  const [options, setOptions] = useState({ vessels: [], carriers: [], agents: [], ports: [] });
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadDate, setLoadDate] = useState(todayISO);
  const [next, setNext] = useState(NEXT);
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const waitTicks = useTicks();
  const sailedTicks = useTicks();
  const { keep: keepWait, clear: clearWait } = waitTicks;
  const { keep: keepSailed, clear: clearSailed } = sailedTicks;

  useEffect(() => {
    http
      .get('/transhipment/sailing/vessels')
      .then((r) => setVessels(r.data.data))
      .catch((err) => showError(apiError(err, 'Could not load the vessels')));
  }, [showError, reloadKey]);
  useEffect(() => {
    http
      .get('/transhipment/options')
      .then((r) => setOptions(r.data))
      .catch((err) => showError(apiError(err, 'Could not load the vessel, agent and port lists')));
  }, [showError]);

  const lists = useMemo(
    () => ({
      vessels: options.vessels.map((v) => ({ value: v._id, label: v.vesselName, hint: v.vesselCode })),
      carriers: options.carriers.map((c) => ({ value: c._id, label: c.name, hint: c.carrierCode })),
      agents: options.agents.map((a) => ({ value: a._id, label: a.agentName, hint: a.agentCode })),
      ports: options.ports.map((p) => ({ value: p._id, label: p.name, hint: p.type === 'ICD' ? `${p.code} · ICD` : p.code })),
    }),
    [options]
  );

  const vessel = vessels.find((v) => v._id === vesselId);
  const vesselOptions = useMemo(
    () => vessels.map((v) => ({ value: v._id, label: v.vesselName, hint: `${v.voyages.length} voyage(s)` })),
    [vessels]
  );
  const choose = (v, voy = '') => {
    const nextParams = {};
    if (v) nextParams.vessel = v;
    if (v && voy) nextParams.voyage = voy;
    setParams(nextParams);
  };
  useEffect(() => {
    if (vessel && !voyage && vessel.voyages.length === 1) setParams({ vessel: vessel._id, voyage: vessel.voyages[0].voyage }, { replace: true });
  }, [vessel, voyage, setParams]);

  useEffect(() => {
    if (!vesselId || !voyage) {
      setData(EMPTY);
      clearWait();
      clearSailed();
      return undefined;
    }
    let alive = true;
    setLoading(true);
    http
      .get('/transhipment/sailing', { params: { vessel: vesselId, voyage } })
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        keepWait(r.data.waiting);
        keepSailed(r.data.sailed);
        // POD: the next port of the waiting containers, unless one was chosen already.
        if (r.data.suggestPod) setNext((n) => (n.pod ? n : { ...n, pod: r.data.suggestPod._id }));
      })
      .catch((err) => alive && showError(apiError(err, 'Could not load the containers')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [vesselId, voyage, reloadKey, showError, keepWait, keepSailed, clearWait, clearSailed]);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);
  const set = (k) => (v) => setNext((n) => ({ ...n, [k]: v }));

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
    if (!next.nextVessel) return toast.error('Next Vessel is required');
    if (!next.nextVoyage.trim()) return toast.error('Next Voyage is required');
    if (!next.pod) return toast.error('POD is required');
    if (!loadDate) return toast.error('Loading Date is required');
    if (loadDate > todayISO()) return toast.error('Loading Date cannot be in the future');
    return send(
      '/transhipment/sailing',
      { vessel: vesselId, voyage, containers: [...waitTicks.ticked], loadDate, ...next, nextVoyage: next.nextVoyage.trim() },
      waitTicks
    );
  };
  const doUndo = () => send('/transhipment/sailing/undo', { containers: [...sailedTicks.ticked] }, sailedTicks, () => setConfirmUndo(false));

  const waitCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'bookingNo', label: 'Booking No', render: (r) => <BookingNo row={r} /> },
    { key: 'blNo', label: 'BL No', render: (r) => <span className="font-mono">{r.blNo || '—'}</span> },
    { key: 'arrivedDate', label: 'Arrived', render: (r) => fmtDate(r.arrivedDate), className: 'whitespace-nowrap' },
    { key: 'nextPort', label: 'Goes to', render: (r) => r.nextPort?.name || r.fpod || '—' },
  ];
  const sailedCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'sailedDate', label: 'Loaded', render: (r) => fmtDate(r.sailedDate), className: 'whitespace-nowrap' },
    { key: 'nextVessel', label: 'Next Vessel', render: (r) => `${r.nextVessel} / ${r.nextVoyage}` },
    { key: 'pod', label: 'POD' },
    { key: 'bookingNo', label: 'Booking No', render: (r) => <BookingNo row={r} /> },
    { key: 'sailedBy', label: 'By', render: (r) => r.sailedBy?.name || '—' },
  ];
  const nWait = waitTicks.ticked.size;
  const nSailed = sailedTicks.ticked.size;
  const chosen = vesselId && voyage;

  return (
    <div className="space-y-6">
      <PageHeader title="T/S Vessel" highlightedText="Sailing" description="Containers that arrived here for transhipment: record the next vessel they are loaded on." />

      <SectionCard title="Choose the vessel they arrived on" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Arrived Vessel" htmlFor="tssVessel">
            <SearchSelect id="tssVessel" value={vesselId} onChange={(v) => choose(v)} options={vesselOptions}
              placeholder="Type a vessel…" emptyText="No containers have arrived for transhipment" />
          </FormField>
          <FormField label="Voyage" htmlFor="tssVoyage">
            <Select id="tssVoyage" value={voyage} onChange={(e) => choose(vesselId, e.target.value)} disabled={!vessel}>
              <option value="">{vessel ? 'Choose a voyage…' : 'Choose a vessel first'}</option>
              {vessel?.voyages.map((v) => (
                <option key={v.voyage} value={v.voyage}>
                  {v.voyage} – {v.waiting} waiting · {v.sailed} sailed onwards
                </option>
              ))}
            </Select>
          </FormField>
          <div>
            <Button variant="outline" onClick={refresh} disabled={loading}>
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Refresh
            </Button>
          </div>
        </div>
        {chosen && <RouteBoxes route={data.route} bookings={data.bookings} />}
      </SectionCard>

      {!chosen ? (
        <div className="rounded-xl border border-dashed">
          <EmptyState icon={Ship}>
            Choose the vessel and voyage the containers arrived on. Containers are listed here after{' '}
            <Link to="/transhipment/vessel-arrived" className="text-link hover:underline">T/S Vessel Arrived</Link>.
          </EmptyState>
        </div>
      ) : (
        <>
          <SectionCard title="Next vessel" icon={Sailboat} contentClassName="space-y-3">
            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <FormField label="Next Vessel" htmlFor="tssNext" required>
                <SearchSelect id="tssNext" value={next.nextVessel} onChange={set('nextVessel')} options={lists.vessels} placeholder="Type a vessel…" />
              </FormField>
              <FormField label="Next Voyage" htmlFor="tssNextVoy" required>
                <Input id="tssNextVoy" value={next.nextVoyage} maxLength={30} onChange={(e) => set('nextVoyage')(e.target.value.toUpperCase())} placeholder="e.g. 045W" />
              </FormField>
              <FormField label="Loading Date" htmlFor="tssDate" required>
                <Input id="tssDate" type="date" value={loadDate} max={todayISO()} onChange={(e) => setLoadDate(e.target.value)} />
              </FormField>
              <FormField label="Vessel Operator" htmlFor="tssOp">
                <SearchSelect id="tssOp" value={next.operator} onChange={set('operator')} options={lists.carriers} placeholder="From Carrier Master…" />
              </FormField>
              <FormField label="Destination Agent" htmlFor="tssAgent">
                <SearchSelect id="tssAgent" value={next.destAgent} onChange={set('destAgent')} options={lists.agents} placeholder="From Agent Master…" />
              </FormField>
              <FormField label="POD" htmlFor="tssPod" required>
                <SearchSelect id="tssPod" value={next.pod} onChange={set('pod')} options={lists.ports} placeholder="Type a port…" />
              </FormField>
            </div>
            <p className="text-sm text-muted-foreground">
              Applied to the containers you tick below.{data.suggestPod ? ` POD was filled in from the bookings: ${data.suggestPod.name}.` : ''}
            </p>
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
            <SectionCard
              title={`Waiting to Sail (${data.waiting.length})`}
              description="Arrived on this vessel and voyage, not loaded onwards yet. Tick the ones that sailed."
              icon={Anchor}
              iconColor="info"
              contentClassName="space-y-3"
              action={
                <Button onClick={doSail} disabled={!nWait || busy}>
                  {busy && nWait ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sailboat className="h-4 w-4" />}
                  Mark Sailed{nWait ? ` ${nWait}` : ''}
                </Button>
              }
            >
              <TickTable label="waiting to sail" rows={data.waiting} columns={waitCols} ticks={waitTicks} busy={busy}
                empty={loading ? 'Loading…' : 'Every container from this voyage has sailed onwards.'} />
            </SectionCard>

            <SectionCard
              title={`Sailed Onwards (${data.sailed.length})`}
              description="Loaded on their next vessel."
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
              <TickTable label="sailed onwards" rows={data.sailed} columns={sailedCols} ticks={sailedTicks} canTick={isAdmin} busy={busy}
                empty={loading ? 'Loading…' : 'Nothing has sailed onwards from this voyage yet.'} />
              <p className="text-sm text-muted-foreground">
                {isAdmin ? 'To fix a mistake, tick containers and press Undo.' : 'Only Admin can undo a T/S sailing.'}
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
        title={`Undo T/S sailing for ${nSailed} container(s)?`}
        message="They go back to Waiting to Sail and their next vessel and POD are cleared."
        confirmLabel="Undo sailing"
      />
    </div>
  );
}
