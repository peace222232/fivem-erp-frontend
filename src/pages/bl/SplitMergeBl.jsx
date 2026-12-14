import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, Combine, FileText, Filter, Loader2, Lock, Merge, PackageOpen, RefreshCw, RotateCcw, Save, Search, Split, Undo2,
} from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge, StatusPill } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/dialog';
import EmptyState from '@/components/ui/empty-state';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { BL_BASE, BlTypeBadge, HoldBadge, isLocked, LOCK_TEXT } from '@/lib/bl';

const SEARCH_BY = [
  { value: 'bookingNo', label: 'Booking No' },
  { value: 'blNo', label: 'BL No' },
  { value: 'actBlNo', label: 'Act BL No' },
];
const NO_FILTER = { from: '', to: '', field: 'bookingNo', match: 'like', value: '' };

const Detail = ({ label, children }) => (
  <div>
    <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
    <div className="text-sm font-medium text-foreground">{children || '—'}</div>
  </div>
);

const route = (b) =>
  [b.portOfLoading?.place?.name, b.portOfDestination?.place?.name].filter(Boolean).join(' → ');

/** Step 1: the search, like TransVision's "SEARCH HERE" box, and the bookings it finds. */
function BookingFinder({ chosenId, onChoose, reloadKey }) {
  const toast = useToast();
  const [form, setForm] = useState(NO_FILTER);
  const [applied, setApplied] = useState(NO_FILTER);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const showError = toast.error;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    http
      .get('/bl/bookings', { params: applied })
      .then((r) => alive && setRows(r.data.data))
      .catch((err) => alive && showError(apiError(err, 'Could not load the bookings')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [applied, showError, reloadKey]);

  const apply = (e) => {
    e.preventDefault();
    if (form.from && form.to && form.to < form.from) {
      toast.error('To Date cannot be before From Date');
      return;
    }
    setApplied({ ...form, value: form.value.trim() });
  };
  const reset = () => {
    setForm(NO_FILTER);
    setApplied(NO_FILTER);
  };
  const filtered = JSON.stringify(applied) !== JSON.stringify(NO_FILTER);

  return (
    <SectionCard
      title="Find the booking"
      description="Only bookings with containers taken out at Container Depot Out can get a BL."
      icon={Search}
      contentClassName="space-y-4"
    >
      <form onSubmit={apply} className="rounded-xl border border-border/60 bg-muted/40 p-3">
        <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
          <FormField label="From Date (booking)" htmlFor="smFrom">
            <Input id="smFrom" type="date" value={form.from} onChange={set('from')} />
          </FormField>
          <FormField label="To Date" htmlFor="smTo">
            <Input id="smTo" type="date" value={form.to} onChange={set('to')} />
          </FormField>
          <FormField label="Search" htmlFor="smField">
            <Select id="smField" value={form.field} onChange={set('field')}>
              {SEARCH_BY.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </FormField>
          <FormField label="Criteria" htmlFor="smMatch">
            <Select id="smMatch" value={form.match} onChange={set('match')}>
              <option value="like">Like</option>
              <option value="equal">Equal To</option>
            </Select>
          </FormField>
          <FormField label="Value" htmlFor="smValue">
            <Input id="smValue" value={form.value} onChange={set('value')} placeholder="e.g. 482915" />
          </FormField>
          <div className="col-span-2 flex gap-2 md:col-span-1">
            <Button type="submit" className="h-9 flex-1 xl:flex-none">
              <Filter className="h-4 w-4" /> Apply Filter
            </Button>
            {filtered && (
              <Button type="button" variant="ghost" size="icon" onClick={reset} title="Reset filters" aria-label="Reset filters">
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </form>

      <div className="max-h-[320px] overflow-auto rounded-md border">
        <Table>
          <THead>
            <tr>
              <TH>Booking No</TH>
              <TH>Booking Date</TH>
              <TH className="min-w-[150px]">Booking Party</TH>
              <TH className="min-w-[160px]">POL → POD</TH>
              <TH>Containers Out</TH>
              <TH className="min-w-[160px]">BLs</TH>
            </tr>
          </THead>
          <TBody>
            {loading && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-sm text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading…
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((b) => (
                <TR
                  key={b._id}
                  onClick={() => onChoose(b._id)}
                  className={cn('cursor-pointer', chosenId === b._id && 'bg-primary/10 hover:bg-primary/15')}
                  aria-selected={chosenId === b._id}
                >
                  <TD className="font-mono font-semibold text-link">
                    <button type="button" className="hover:underline" onClick={() => onChoose(b._id)}>{b.bookingNo}</button>
                    {b.doNo && <span className="block text-xs font-normal text-muted-foreground">DO {b.doNo}</span>}
                  </TD>
                  <TD className="whitespace-nowrap">{fmtDate(b.bookingDate)}</TD>
                  <TD>{b.bookingParty?.partyName || '—'}</TD>
                  <TD>{route(b) || '—'}</TD>
                  <TD>{b.containersOut}</TD>
                  <TD>
                    {b.blNos.length ? (
                      <span className="flex flex-wrap gap-1">
                        {b.blNos.map((n) => <Badge key={n} variant="default" className="font-mono">{n}</Badge>)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">No BL yet</span>
                    )}
                  </TD>
                </TR>
              ))}
            {!loading && !rows.length && (
              <tr>
                <td colSpan={6} className="p-0">
                  <EmptyState icon={PackageOpen}>
                    {filtered ? 'No booking matches this filter.' : 'No booking has containers out of the depot yet. Take containers out in Container Depot Out first.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </div>
    </SectionCard>
  );
}

/** One BL of the booking: its containers, Act BL No and Merge. */
function BlCard({ bl, others, user, busy, onSaveAct, onMerge }) {
  const [act, setAct] = useState(bl.actBlNo || '');
  const [into, setInto] = useState('');
  useEffect(() => setAct(bl.actBlNo || ''), [bl.actBlNo]);
  const locked = isLocked(bl, user);
  const actChanged = act.trim().toUpperCase() !== (bl.actBlNo || '');

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-base font-bold text-foreground">{bl.blNo}</div>
          <div className="text-xs text-muted-foreground">Made {fmtDate(bl.createdAt)} · {bl.containerCount} container(s)</div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <BlTypeBadge type={bl.blType} />
          <Badge variant="muted">{bl.blStatus}</Badge>
          <HoldBadge hold={bl.holdStatus} />
          {locked && <Lock className="h-4 w-4 text-muted-foreground" aria-label={LOCK_TEXT} title={LOCK_TEXT} />}
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {bl.containerNos.map((n) => (
          <span key={n} className="rounded-md bg-deep px-2 py-0.5 font-mono text-xs font-semibold text-white">{n}</span>
        ))}
      </div>

      <div className="flex items-end gap-2">
        <FormField label="Act BL No" htmlFor={`act-${bl._id}`} className="flex-1">
          <Input id={`act-${bl._id}`} value={act} maxLength={40} disabled={locked || busy}
            onChange={(e) => setAct(e.target.value.toUpperCase())} placeholder="Type when you have it" />
        </FormField>
        <Button variant="outline" onClick={() => onSaveAct(bl, act.trim())} disabled={locked || busy || !actChanged}>
          <Save className="h-4 w-4" /> Save
        </Button>
      </div>

      {others.length > 0 && (
        <div className="flex items-end gap-2">
          <FormField label="Merge into" htmlFor={`merge-${bl._id}`} className="flex-1">
            <Select id={`merge-${bl._id}`} value={into} onChange={(e) => setInto(e.target.value)} disabled={locked || busy}>
              <option value="">Choose a BL…</option>
              {others.map((o) => <option key={o._id} value={o._id}>{o.blNo}</option>)}
            </Select>
          </FormField>
          <Button variant="outline" onClick={() => onMerge(bl, others.find((o) => o._id === into))} disabled={locked || busy || !into}>
            <Merge className="h-4 w-4" /> Merge
          </Button>
        </div>
      )}

      <Link to={`${BL_BASE}/${bl._id}`} className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-link hover:underline">
        <FileText className="h-4 w-4" /> Open the Bill of Lading <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

export default function SplitMergeBl() {
  const toast = useToast();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const bookingId = params.get('booking') || '';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [ticked, setTicked] = useState(new Set());
  const [moveTo, setMoveTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, message, label, run }

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const choose = (id) => {
    setTicked(new Set());
    setMoveTo('');
    setParams(id ? { booking: id } : {});
  };

  useEffect(() => {
    if (!bookingId) {
      setData(null);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setLoadError('');
    http
      .get(`/bl/booking/${bookingId}`)
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        // Drop ticks for containers that are no longer listed.
        setTicked((t) => new Set([...t].filter((id) => r.data.containers.some((c) => c._id === id))));
      })
      .catch((err) => alive && setLoadError(apiError(err, 'Could not load the booking')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [bookingId, reloadKey]);

  const booking = data?.booking;
  const containers = data?.containers || [];
  const bls = data?.bls || [];
  const chosen = containers.filter((c) => ticked.has(c._id));
  const allTicked = containers.length > 0 && chosen.length === containers.length;
  const lockedIds = useMemo(() => new Set(bls.filter((b) => isLocked(b, user)).map((b) => b._id)), [bls, user]);

  const toggle = (id) =>
    setTicked((t) => {
      const n = new Set(t);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleAll = () => setTicked(allTicked ? new Set() : new Set(containers.map((c) => c._id)));

  /** The BLs that would be left with no containers if the ticked containers leave them (target stays). */
  const emptiedBy = (target) =>
    bls.filter((b) => b._id !== target && b.containerCount > 0 && b.containerCount === chosen.filter((c) => c.bl?._id === b._id).length);

  const run = async (job) => {
    setBusy(true);
    try {
      const { data: res } = await job();
      toast.success(res.message);
      setTicked(new Set());
      setMoveTo('');
      reload();
    } catch (err) {
      toast.error(apiError(err));
      if ([403, 404, 409].includes(err.response?.status)) reload();
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const assign = (target) => {
    const job = () => http.post(`/bl/booking/${bookingId}/assign`, { containers: chosen.map((c) => c._id), target });
    const gone = emptiedBy(target === 'new' || target === 'none' ? '' : target);
    if (!gone.length) return run(job);
    setConfirm({
      title: 'A BL will be deleted',
      message: `BL ${gone.map((b) => b.blNo).join(', ')} will have no containers left and will be deleted, with everything typed on it. Its number is not used again. Go ahead?`,
      label: 'Yes, go ahead',
      run: () => run(job),
    });
  };

  const merge = (from, into) =>
    setConfirm({
      title: `Merge ${from.blNo} into ${into.blNo}?`,
      message: `The ${from.containerCount} container(s) of BL ${from.blNo} move to BL ${into.blNo} (with their seals and weights). BL ${from.blNo} is then deleted, with everything typed on it, and its number is not used again.`,
      label: 'Merge',
      run: () => run(() => http.post(`/bl/${from._id}/merge`, { into: into._id })),
    });

  const saveAct = (bl, actBlNo) => run(() => http.patch(`/bl/${bl._id}/act-bl`, { actBlNo }));

  const touchesLocked = chosen.some((c) => c.bl && lockedIds.has(c.bl._id)) || lockedIds.has(moveTo);
  const onBl = chosen.filter((c) => c.bl).length;
  const pol = booking?.portOfLoading?.place;
  const pod = booking?.portOfDestination?.place;

  return (
    <div className={cn('space-y-6', chosen.length > 0 && 'pb-28')}>
      <PageHeader
        title="Split or Merge"
        highlightedText="BL"
        description="Group a booking's Depot Out containers into Bills of Lading: one BL, or split into several."
      />

      <BookingFinder chosenId={bookingId} onChoose={choose} reloadKey={reloadKey} />

      {bookingId && loading && !data && (
        <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      )}
      {loadError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{loadError}</p>}

      {booking && (
        <>
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4 md:grid-cols-4">
            <Detail label="Booking No">
              <Link to={`/export/booking-shipment/${booking._id}/view`} className="font-mono text-link hover:underline">{booking.bookingNo}</Link>
            </Detail>
            <Detail label="DO No">{booking.doNo}</Detail>
            <Detail label="Booking Party">{booking.bookingParty?.partyName}</Detail>
            <Detail label="Status"><StatusPill status={booking.status} /></Detail>
            <Detail label="Port of Loading">{pol && `${pol.name} (${pol.code})`}</Detail>
            <Detail label="Port of Destination">{pod && `${pod.name} (${pod.code})`}</Detail>
            <Detail label="Containers out">{containers.length}</Detail>
            <Detail label="BLs made">
              {bls.length}
              {data.expectedBls != null && (
                <span className={cn('ml-1 text-xs', bls.length === data.expectedBls ? 'text-success' : 'text-warning')}>
                  (booking says {data.expectedBls})
                </span>
              )}
            </Detail>
          </div>

          <div className="space-y-6">
            <SectionCard
              title={`Containers (${containers.length})`}
              description="Tick containers, then make a new BL from them, move them to a BL, or take them off their BL."
              icon={Split}
              iconColor="info"
              action={
                <Button variant="outline" size="icon" onClick={reload} title="Refresh" aria-label="Refresh" disabled={loading}>
                  <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
                </Button>
              }
              contentClassName="space-y-3"
            >
              <div className="max-h-[460px] overflow-auto rounded-md border">
                <Table>
                  <THead>
                    <tr>
                      <TH className="w-10">
                        <input type="checkbox" aria-label="Tick all containers" checked={allTicked} onChange={toggleAll}
                          disabled={!containers.length} className="h-4 w-4 cursor-pointer accent-[hsl(var(--primary))]" />
                      </TH>
                      <TH>Container No</TH>
                      <TH>Size / Type</TH>
                      <TH className="min-w-[150px]">Line · Vessel / Voyage</TH>
                      <TH>Out Date</TH>
                      <TH>BL No</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {containers.map((c) => (
                      <TR key={c._id} className={cn('cursor-pointer', ticked.has(c._id) && 'bg-primary/10 hover:bg-primary/15')} onClick={() => toggle(c._id)}>
                        <TD onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" aria-label={`Tick ${c.containerNo}`} checked={ticked.has(c._id)} onChange={() => toggle(c._id)}
                            className="h-4 w-4 cursor-pointer accent-[hsl(var(--primary))]" />
                        </TD>
                        <TD className="font-mono font-semibold">{c.containerNo}</TD>
                        <TD>{c.size}{c.containerType} <span className="text-xs text-muted-foreground">{c.cargoStatus}</span></TD>
                        <TD>
                          {c.lineNo ? `Line ${c.lineNo}` : '—'}
                          {c.vesselVoyage && <span className="block text-xs text-muted-foreground">{c.vesselVoyage}</span>}
                        </TD>
                        <TD className="whitespace-nowrap">{fmtDate(c.outDate)}</TD>
                        <TD>
                          {c.bl ? (
                            <span className="inline-flex items-center gap-1">
                              <Badge variant="default" className="font-mono">{c.bl.blNo}</Badge>
                              {lockedIds.has(c.bl._id) && <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-label={LOCK_TEXT} title={LOCK_TEXT} />}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Not on a BL</span>
                          )}
                        </TD>
                      </TR>
                    ))}
                    {!containers.length && (
                      <tr>
                        <td colSpan={6} className="p-0">
                          <EmptyState icon={PackageOpen}>No containers are out of the depot for this booking.</EmptyState>
                        </td>
                      </tr>
                    )}
                  </TBody>
                </Table>
              </div>
              <p className="text-sm text-muted-foreground">
                To split, tick some containers and press <strong>Generate BL</strong>, then do the same for the rest.
                To merge, use <strong>Merge into</strong> on a BL, or tick containers and <strong>Move</strong> them to another BL.
              </p>
            </SectionCard>

            <SectionCard
              title={`BLs of this booking (${bls.length})`}
              description="Merging only joins BLs of the same booking."
              icon={Combine}
              iconColor="success"
              contentClassName="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3"
            >
              {bls.map((bl) => (
                <BlCard
                  key={bl._id}
                  bl={bl}
                  others={bls.filter((o) => o._id !== bl._id && !isLocked(o, user))}
                  user={user}
                  busy={busy}
                  onSaveAct={saveAct}
                  onMerge={merge}
                />
              ))}
              {!bls.length && (
                <div className="rounded-xl border border-dashed border-border md:col-span-2 2xl:col-span-3">
                  <EmptyState icon={FileText}>No BL yet. Tick containers and press Generate BL.</EmptyState>
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}

      {chosen.length > 0 && (
        <div
          role="region"
          aria-label="Ticked containers"
          className="fixed bottom-6 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 flex-wrap items-center gap-2 rounded-2xl bg-deep px-3 py-3 text-white shadow-xl shadow-deep/25 dark:ring-1 dark:ring-white/10 sm:px-4"
        >
          <span className="mr-auto whitespace-nowrap text-sm">
            <span className="mr-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-surface px-1.5 text-xs font-semibold text-brand-900">
              {chosen.length}
            </span>
            ticked{touchesLocked && <span className="ml-2 text-xs text-ice-100">· includes an SOB BL (Admin only)</span>}
          </span>
          <Button size="sm" onClick={() => assign('new')} disabled={busy || touchesLocked} title="Make a new BL from the ticked containers">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Split className="h-4 w-4" />} Generate BL
          </Button>
          {bls.length > 0 && (
            <span className="flex items-center gap-1">
              <Select aria-label="Move to BL" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}
                className="h-8 w-44 border-white/20 bg-white/10 text-white [&>option]:text-foreground">
                <option value="">Move to BL…</option>
                {bls.map((b) => <option key={b._id} value={b._id}>{b.blNo}</option>)}
              </Select>
              <Button size="sm" variant="secondary" onClick={() => assign(moveTo)} disabled={busy || !moveTo || touchesLocked}>
                <ArrowRight className="h-4 w-4" /> Move
              </Button>
            </span>
          )}
          {onBl > 0 && (
            <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={() => assign('none')} disabled={busy || touchesLocked}>
              <Undo2 className="h-4 w-4" /> Take off BL
            </Button>
          )}
          <Button size="sm" variant="ghost" className="text-white/80 hover:bg-white/10 hover:text-white" onClick={() => setTicked(new Set())} disabled={busy}>
            Clear
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => !busy && setConfirm(null)}
        onConfirm={() => confirm?.run()}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.label}
        busy={busy}
      />
    </div>
  );
}
