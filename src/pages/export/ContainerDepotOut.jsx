import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Loader2, RefreshCw, Undo2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import SearchSelect from '@/components/ui/search-select';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';

const lineLabel = (l) =>
  `Line ${l.no}: ${l.quantity} × ${l.size}${l.containerType}` +
  (l.depotId ? ` – ${l.depotId.name} (${l.outCount}/${l.quantity} out)` : ' – no depot chosen');

const Detail = ({ label, children }) => (
  <div>
    <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-sm font-medium text-slate-800">{children || '—'}</div>
  </div>
);

/** A list of containers with tick boxes (the tick boxes are left out when onToggle is not given). */
function ContainerList({ rows, picked, onToggle, onToggleAll, dateKey, dateLabel, empty }) {
  const allPicked = rows.length > 0 && rows.every((c) => picked.has(c._id));
  return (
    <div className="max-h-[420px] overflow-auto rounded-md border">
      <Table>
        <THead>
          <tr>
            {onToggle && (
              <TH className="w-10">
                <input type="checkbox" aria-label="Tick all" checked={allPicked} onChange={() => onToggleAll(!allPicked)}
                  disabled={!rows.length} className="h-4 w-4 accent-sky-700" />
              </TH>
            )}
            <TH>Container No</TH>
            <TH>Size / Type</TH>
            <TH>{dateLabel}</TH>
          </tr>
        </THead>
        <TBody>
          {rows.map((c) => (
            <TR key={c._id} className={cn(picked.has(c._id) && 'bg-sky-50')}>
              {onToggle && (
                <TD>
                  <input type="checkbox" aria-label={`Tick ${c.containerNo}`} checked={picked.has(c._id)}
                    onChange={() => onToggle(c._id)} className="h-4 w-4 accent-sky-700" />
                </TD>
              )}
              <TD className="font-mono font-semibold">{c.containerNo}</TD>
              <TD>{c.size}{c.containerType}</TD>
              <TD className="whitespace-nowrap">{fmtDate(c[dateKey])}{c.portDoNo ? <span className="block text-xs text-muted-foreground">Port DO {c.portDoNo}</span> : null}</TD>
            </TR>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={onToggle ? 4 : 3} className="py-8 text-center text-sm text-muted-foreground">{empty}</td>
            </tr>
          )}
        </TBody>
      </Table>
    </div>
  );
}

export default function ContainerDepotOut() {
  const toast = useToast();
  const showError = toast.error;
  const { isAdmin } = useAuth();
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
  const [toOut, setToOut] = useState(new Set());
  const [toBack, setToBack] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [confirmBack, setConfirmBack] = useState(false);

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
    setToOut(new Set());
    setToBack(new Set());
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

  const toggle = (setter) => (id) =>
    setter((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const tickAllAvailable = (on) => setToOut(on ? new Set(available.slice(0, remaining).map((c) => c._id)) : new Set());

  const takeOut = async () => {
    if (!toOut.size) {
      toast.error('Tick the containers to take out of the depot');
      return;
    }
    if (toOut.size > remaining) {
      toast.error(`This line needs only ${remaining} more container(s); you ticked ${toOut.size}`);
      return;
    }
    if (!outDate) {
      toast.error('Out Date is required');
      return;
    }
    setBusy(true);
    try {
      const { data: res } = await http.post(`/depot-out/${bookingId}/out`, {
        lineId: line._id, containers: [...toOut], outDate, portDoNo,
      });
      toast.success(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const putBack = async () => {
    setBusy(true);
    try {
      const { data: res } = await http.post(`/depot-out/${bookingId}/back`, { containers: [...toBack] });
      toast.success(res.message);
      setConfirmBack(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);
  const pod = booking?.portOfDestination?.place;
  const pol = booking?.portOfLoading?.place;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="gap-3">
          <CardTitle>Container Depot Out</CardTitle>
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
        </CardHeader>
        <CardContent>
          {!bookingId && (
            <p className="rounded-md border border-dashed bg-slate-50 px-4 py-6 text-center text-sm text-muted-foreground">
              Choose a Booking No, DO No or Ref No. Only bookings whose container lines have a depot are listed.
            </p>
          )}
          {loading && (
            <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </p>
          )}
          {loadError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{loadError}</p>}
          {booking && !loading && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 rounded-md border bg-slate-50/60 p-4 md:grid-cols-4">
                <Detail label="Booking No">{booking.bookingNo}</Detail>
                <Detail label="Booking Date">{fmtDate(booking.bookingDate)}</Detail>
                <Detail label="DO No / Ref No">{booking.doNo} / {booking.refNo}</Detail>
                <Detail label="Status">
                  <Badge variant={booking.status === 'Cancelled' ? 'danger' : 'default'}>{booking.status}</Badge>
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
                <div className="grid grid-cols-2 gap-4 rounded-md border p-4 md:grid-cols-4">
                  <Detail label="Vessel / Voyage">
                    {line.vessel?.vesselName} {line.voyage && `/ ${line.voyage}`}
                  </Detail>
                  <Detail label="Containers">{line.quantity} × {line.size}{line.containerType} {line.containerStatus}</Detail>
                  <Detail label="Depot">{line.depotId?.name}</Detail>
                  <Detail label="Out so far">
                    <Badge variant={remaining ? 'warning' : 'success'}>{line.outCount} of {line.quantity}</Badge>
                  </Detail>
                  <Detail label="Commodity">{line.commodity}{line.commodityDescription && ` – ${line.commodityDescription}`}</Detail>
                  <Detail label="ETD">{fmtDate(line.etd)}</Detail>
                  <Detail label="Cut Off">{fmtDate(line.cutOffDate)} {line.cutOffTime}</Detail>
                  <Detail label="Line">{line.containerLine}</Detail>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {booking && line && !loading && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                Available at {line.depotId?.name} <span className="font-normal text-muted-foreground">({data.available.length})</span>
              </CardTitle>
              <div className="flex gap-2">
                <Input aria-label="Search container no" placeholder="Search container no…" value={search}
                  onChange={(e) => setSearch(e.target.value)} className="h-9 w-48" />
                <Button variant="outline" size="icon" onClick={refresh} title="Refresh" aria-label="Refresh">
                  <RefreshCw className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <ContainerList rows={available} picked={toOut} onToggle={toggle(setToOut)} onToggleAll={tickAllAvailable}
                dateKey="inDate" dateLabel="In Date"
                empty={`No available ${line.size}${line.containerType} containers at this depot. Add them in Container Master.`} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={cn('text-sm', toOut.size > remaining ? 'text-red-700' : 'text-muted-foreground')}>
                  {remaining ? `Ticked ${toOut.size} · this line needs ${remaining} more` : 'This line has all its containers out.'}
                </p>
                <Button onClick={takeOut} disabled={busy || !toOut.size || booking.status === 'Cancelled'}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  SAVE DEPOT OUT
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                Depot Out for this line <span className="font-normal text-muted-foreground">({data.out.length})</span>
              </CardTitle>
              {isAdmin && (
                <Button variant="outline" onClick={() => setConfirmBack(true)} disabled={busy || !toBack.size}>
                  <Undo2 className="h-4 w-4" /> PUT BACK ({toBack.size})
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <ContainerList rows={data.out} picked={toBack}
                onToggle={isAdmin ? toggle(setToBack) : undefined}
                onToggleAll={(on) => setToBack(on ? new Set(data.out.map((c) => c._id)) : new Set())}
                dateKey="outDate" dateLabel="Out Date" empty="No containers out yet." />
              {!isAdmin && data.out.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">Only an Admin can put containers back as Available.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmBack}
        onClose={() => setConfirmBack(false)}
        onConfirm={putBack}
        busy={busy}
        title="Put these containers back?"
        message={`${toBack.size} container(s) will be Available again at their depot and no longer linked to booking ${booking?.bookingNo || ''}.`}
        confirmLabel="Put back"
      />
    </div>
  );
}
