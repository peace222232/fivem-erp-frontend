import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Anchor, Loader2, RefreshCw, Search, Ship, ShipWheel, Undo2 } from 'lucide-react';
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

const EMPTY = { route: {}, bookings: [], due: [], arrived: [] };

/**
 * Transhipment → T/S Vessel Arrived: containers of any branch's bookings that tranship at this branch's port.
 * Choose the vessel and voyage they come on, tick the ones that arrived, press Mark Arrived.
 */
export default function TsVesselArrived() {
  const toast = useToast();
  const showError = toast.error;
  const { user, branch } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [params, setParams] = useSearchParams();
  const vesselId = params.get('vessel') || '';
  const voyage = params.get('voyage') || '';

  const [vessels, setVessels] = useState([]);
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [arrivedDate, setArrivedDate] = useState(todayISO);
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const dueTicks = useTicks();
  const arrivedTicks = useTicks();
  const { keep: keepDue, clear: clearDue } = dueTicks;
  const { keep: keepArrived, clear: clearArrived } = arrivedTicks;

  useEffect(() => {
    http
      .get('/transhipment/arrived/vessels')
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
  useEffect(() => {
    if (vessel && !voyage && vessel.voyages.length === 1) setParams({ vessel: vessel._id, voyage: vessel.voyages[0].voyage }, { replace: true });
  }, [vessel, voyage, setParams]);

  useEffect(() => {
    if (!vesselId || !voyage) {
      setData(EMPTY);
      clearDue();
      clearArrived();
      return undefined;
    }
    let alive = true;
    setLoading(true);
    http
      .get('/transhipment/arrived', { params: { vessel: vesselId, voyage } })
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        keepDue(r.data.due);
        keepArrived(r.data.arrived);
      })
      .catch((err) => alive && showError(apiError(err, 'Could not load the containers')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [vesselId, voyage, reloadKey, showError, keepDue, keepArrived, clearDue, clearArrived]);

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
  const doArrive = () => {
    if (!arrivedDate) return toast.error('T/S Arrived Date is required');
    if (arrivedDate > todayISO()) return toast.error('T/S Arrived Date cannot be in the future');
    return send('/transhipment/arrived', { vessel: vesselId, voyage, containers: [...dueTicks.ticked], arrivedDate }, dueTicks);
  };
  const doUndo = () => send('/transhipment/arrived/undo', { containers: [...arrivedTicks.ticked] }, arrivedTicks, () => setConfirmUndo(false));

  const dueCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'bookingNo', label: 'Booking No', render: (r) => <BookingNo row={r} /> },
    { key: 'blNo', label: 'BL No', render: (r) => <span className="font-mono">{r.blNo || '—'}</span> },
    { key: 'tsPort', label: 'T/S Port' },
    { key: 'fpod', label: 'FPOD' },
    { key: 'readyDate', label: 'Sailed', render: (r) => fmtDate(r.readyDate), className: 'whitespace-nowrap' },
  ];
  const arrivedCols = [
    { key: 'containerNo', label: 'Container No', render: mono },
    { key: 'size', label: 'Size / Type', render: sizeOf },
    { key: 'arrivedDate', label: 'Arrived', render: (r) => fmtDate(r.arrivedDate), className: 'whitespace-nowrap' },
    { key: 'bookingNo', label: 'Booking No', render: (r) => <BookingNo row={r} /> },
    { key: 'tsPort', label: 'T/S Port' },
    { key: 'status', label: 'Onwards', render: (r) => (r.sailedDate ? `Sailed ${fmtDate(r.sailedDate)}` : 'Waiting') },
    { key: 'arrivedBy', label: 'By', render: (r) => r.arrivedBy?.name || '—' },
  ];
  const nDue = dueTicks.ticked.size;
  const nArrived = arrivedTicks.ticked.size;
  const chosen = vesselId && voyage;

  return (
    <div className="space-y-6">
      <PageHeader
        title="T/S Vessel"
        highlightedText="Arrived"
        description={`Containers of any branch's bookings that tranship at ${branch?.name || 'this branch'}'s port: record the day they arrive.`}
      />

      <SectionCard title="Choose the arriving vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Vessel Name" htmlFor="tsaVessel">
            <SearchSelect id="tsaVessel" value={vesselId} onChange={(v) => choose(v)} options={vesselOptions}
              placeholder="Type a vessel…" emptyText="No vessel is bringing containers to tranship here" />
          </FormField>
          <FormField label="Voyage" htmlFor="tsaVoyage">
            <Select id="tsaVoyage" value={voyage} onChange={(e) => choose(vesselId, e.target.value)} disabled={!vessel}>
              <option value="">{vessel ? 'Choose a voyage…' : 'Choose a vessel first'}</option>
              {vessel?.voyages.map((v) => (
                <option key={v.voyage} value={v.voyage}>
                  {v.voyage} – {v.waiting} due · {v.arrived} arrived
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="T/S Arrived Date" htmlFor="tsaDate" required>
            <Input id="tsaDate" type="date" value={arrivedDate} max={todayISO()} onChange={(e) => setArrivedDate(e.target.value)} />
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
            Choose a vessel and voyage. Only vessels carrying containers whose booking has a T/S port of {branch?.name || 'this branch'} are listed, once they have sailed from the port before.
          </EmptyState>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
          <SectionCard
            title={`Due to Arrive (${data.due.length})`}
            description="On this vessel and voyage, to tranship here. Tick the ones that arrived."
            icon={Anchor}
            iconColor="info"
            contentClassName="space-y-3"
            action={
              <Button onClick={doArrive} disabled={!nDue || busy}>
                {busy && nDue ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShipWheel className="h-4 w-4" />}
                Mark Arrived{nDue ? ` ${nDue}` : ''}
              </Button>
            }
          >
            <TickTable label="due to arrive" rows={data.due} columns={dueCols} ticks={dueTicks} busy={busy}
              empty={loading ? 'Loading…' : 'Nothing left to arrive on this voyage.'} />
            <p className="text-sm text-muted-foreground">
              Ticked containers get the T/S Arrived Date above ({fmtDate(arrivedDate) || 'not chosen'}). Then load them onwards on T/S Vessel Sailing.
            </p>
          </SectionCard>

          <SectionCard
            title={`Arrived Containers (${data.arrived.length})`}
            description="Arrived here on this vessel and voyage."
            icon={ShipWheel}
            iconColor="success"
            contentClassName="space-y-3"
            action={
              isAdmin && (
                <Button variant="outline" onClick={() => setConfirmUndo(true)} disabled={!nArrived || busy}>
                  <Undo2 className="h-4 w-4" /> Undo{nArrived ? ` ${nArrived}` : ''}
                </Button>
              )
            }
          >
            <TickTable label="arrived" rows={data.arrived} columns={arrivedCols} ticks={arrivedTicks} canTick={isAdmin} busy={busy}
              empty={loading ? 'Loading…' : 'Nothing has arrived on this voyage yet.'} />
            <p className="text-sm text-muted-foreground">
              {isAdmin ? 'To fix a mistake, tick containers and press Undo (not after they sailed onwards).' : 'Only Admin can undo an arrival.'}
            </p>
          </SectionCard>
        </div>
      )}

      <ConfirmDialog
        open={confirmUndo}
        onClose={() => setConfirmUndo(false)}
        onConfirm={doUndo}
        busy={busy}
        title={`Undo T/S arrival for ${nArrived} container(s)?`}
        message="They go back to Due to Arrive."
        confirmLabel="Undo arrival"
      />
    </div>
  );
}
