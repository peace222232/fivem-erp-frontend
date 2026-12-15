import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Anchor, ArrowLeft, BadgeIndianRupee, Boxes, CalendarCheck, CalendarClock, FilePlus2, FileText, History, Info, Loader2, MapPin,
  PackageOpen, Pencil, ScrollText, Ship, UserRound, ArrowDownToLine, Sailboat, Check, X, Clock,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import StatsCard from '@/components/dashboard/StatsCard';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/badge';
import EmptyState from '@/components/ui/empty-state';
import ContainerBlocks from '@/components/ContainerBlocks';
import { useToast } from '@/components/ui/toast';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, LEGS } from '@/lib/booking';
import { downloadCro } from '@/lib/croPdf';
import { BOOKING_BASE } from './BookingTabs';
import { BL_BASE, BlTypeBadge, HoldBadge, SPLIT_BASE } from '@/lib/bl';

const DEPOT_OUT = '/export/container-depot-out';
const PORT_IN = '/export/container-port-in';
const SAILING = '/export/vessel-sailing';
const INVOICE = '/bill-process/export-invoice';

const Fact = ({ label, children, className }) => (
  <div className={className}>
    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
    <div className="mt-0.5 text-sm font-medium text-brand-900">{children || '—'}</div>
  </div>
);

const DAY = 24 * 60 * 60 * 1000;
const sortTime = (a) => new Date(a.at).getTime() + (a.dateOnly ? DAY - 3 + a.dateOnly : 0);
const fmtDateTime = (v) =>
  v ? new Date(v).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

/** The booking's route, left to right: only the legs that are filled in. */
function RouteStrip({ booking }) {
  const stops = LEGS.map((leg) => ({ ...leg, place: booking[leg.key]?.place }))
    .filter((s) => s.place)
    .map((s) => ({ ...s, main: s.key === 'portOfLoading' || s.key === 'portOfDestination' }));
  if (!stops.length) return <p className="text-sm text-muted-foreground">No route entered.</p>;
  return (
    <ol className="flex flex-wrap items-start gap-y-4">
      {stops.map((s, i) => (
        <li key={s.key} className="flex items-start">
          <div className="flex w-32 flex-col items-center text-center sm:w-36">
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full ring-4',
                s.main ? 'bg-primary text-primary-foreground ring-brand-50' : 'bg-surface text-link ring-sand-100 border border-brand-200'
              )}
            >
              {s.main ? <Anchor className="h-4 w-4" /> : <MapPin className="h-3.5 w-3.5" />}
            </span>
            <span className="mt-2 text-sm font-semibold text-brand-900">{s.place.name}</span>
            <span className="text-[11px] text-slate-500">{s.place.code ? `${s.place.code} · ` : ''}{s.label}</span>
          </div>
          {i < stops.length - 1 && <span className="mt-4 h-0.5 w-6 shrink-0 bg-brand-200 sm:w-10" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

/** Where clicking a step takes you. */
function stepLink(key, b) {
  const blLink = (pick) => {
    const bl = b.bls?.find(pick) || b.bls?.[0];
    return bl ? `${BL_BASE}/${bl._id}` : SPLIT_BASE;
  };
  return {
    booked: `${BOOKING_BASE}/${b._id}`,
    out: `${DEPOT_OUT}?booking=${b._id}`,
    draft: blLink(() => false),
    portIn: `${PORT_IN}?booking=${b._id}`,
    sailed: SAILING,
    approved: INVOICE,
    paid: INVOICE,
    final: blLink((x) => x.blType === 'DRAFT'),
  }[key];
}

const STEP_LOOK = {
  done: { dot: 'bg-emerald-600 text-white ring-emerald-100 dark:ring-emerald-900/40', icon: Check, text: 'text-emerald-700 dark:text-emerald-400', line: 'bg-emerald-500' },
  pending: { dot: 'bg-red-600 text-white ring-red-100 dark:ring-red-900/40', icon: X, text: 'text-red-700 dark:text-red-400', line: 'bg-red-200 dark:bg-red-900/50' },
  credit: { dot: 'bg-amber-500 text-white ring-amber-100 dark:ring-amber-900/40', icon: Clock, text: 'text-amber-700 dark:text-amber-400', line: 'bg-amber-300' },
};

/**
 * Booking 360's step bar: Booked → DO (CRO) issued → Containers out → Draft BL Prepared → Container Port In →
 * Vessel Sailed → Invoice approved → Invoice Paid → Final BL issued. Green ✔ done, red ✗ pending, amber = CREDIT.
 * Clicking a step opens its screen (the CRO step downloads the CRO PDF).
 */
function StepBar({ booking: b, onCro }) {
  const navigate = useNavigate();
  const done = b.steps.filter((s) => s.state === 'done').length;
  const next = b.steps.find((s) => s.state !== 'done');
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-brand-900">Shipment progress</h2>
        <span className="text-xs text-muted-foreground">
          {done} of {b.steps.length} done
          {next ? <> · next: <span className="font-medium text-foreground">{next.label}</span></> : ' · complete'}
        </span>
      </div>
      {b.status === 'Cancelled' && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300" role="alert">
          This booking is Cancelled.
        </p>
      )}
      <ol className="flex overflow-x-auto pb-1">
        {b.steps.map((s, i) => {
          const look = STEP_LOOK[s.state] || STEP_LOOK.pending;
          const Icon = look.icon;
          const to = stepLink(s.key, b);
          const go = s.key === 'cro' ? (s.state === 'done' ? null : onCro) : to ? () => navigate(to) : null;
          const tip = s.key === 'cro' ? (s.state === 'done' ? undefined : 'Download the CRO PDF') : to ? `Open ${s.label}` : undefined;
          const prev = i > 0 ? STEP_LOOK[b.steps[i - 1].state] || STEP_LOOK.pending : null;
          return (
            <li key={s.key} className="relative flex min-w-[5.75rem] flex-1 flex-col items-center text-center">
              {prev && <span className={cn('absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2', prev.line)} aria-hidden="true" />}
              <button
                type="button"
                onClick={go || undefined}
                disabled={!go}
                title={tip}
                aria-label={`${s.label}: ${s.state === 'done' ? 'done' : s.state === 'credit' ? 'on credit' : 'pending'}${s.note ? `, ${s.note}` : ''}`}
                className="group relative z-10 flex flex-col items-center rounded-md px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              >
                <span className={cn('flex h-8 w-8 items-center justify-center rounded-full ring-4 transition-transform', look.dot, go && 'group-hover:scale-110')}>
                  <Icon className="h-4 w-4" strokeWidth={3} />
                </span>
                <span className={cn('mt-2 text-xs font-semibold leading-tight', look.text, go && 'group-hover:underline')}>{s.label}</span>
              </button>
              <span className="mt-1 px-1 text-[11px] leading-snug text-muted-foreground">
                {s.state === 'done' ? (
                  <>
                    {s.date ? fmtDate(s.date) : s.note}
                    {s.by && <span className="block truncate">{s.by}</span>}
                  </>
                ) : (
                  s.note
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export default function BookingOverview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [b, setB] = useState(null);
  const [error, setError] = useState('');
  const [makingPdf, setMakingPdf] = useState(false);

  useEffect(() => {
    let alive = true;
    setB(null);
    setError('');
    http
      .get(`/bookings/${id}/overview`)
      .then((r) => alive && setB(r.data))
      .catch((err) => alive && setError(apiError(err, 'Could not load the booking')));
    return () => {
      alive = false;
    };
  }, [id]);
  // Reload quietly (after the CRO download, so its step turns green).
  const reload = () => http.get(`/bookings/${id}/overview`).then((r) => setB(r.data)).catch(() => {});

  const toPdf = async () => {
    setMakingPdf(true);
    try {
      await downloadCro([id]);
      toast.success('CRO downloaded');
      reload();
    } catch (err) {
      toast.error(apiError(err, 'Could not make the CRO PDF'));
    } finally {
      setMakingPdf(false);
    }
  };

  if (error) {
    return (
      <Card>
        <EmptyState icon={FileText} title="Booking not found" action={<Button variant="outline" onClick={() => navigate(BOOKING_BASE)}>Back to bookings</Button>}>
          {error}
        </EmptyState>
      </Card>
    );
  }
  if (!b) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading booking">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-64 max-w-full" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  const totalQty = b.lines.reduce((s, l) => s + (l.quantity || 0), 0);
  const totalOut = b.lines.reduce((s, l) => s + (l.outCount || 0), 0);
  const hasDepot = b.lines.some((l) => l.depotId);
  const byLine = (lineId) => b.containers.filter((c) => String(c.bookingLine) === String(lineId));
  const totalPortIn = b.containers.filter((c) => c.portInDate).length;
  const totalSailed = b.containers.filter((c) => c.sailDate).length;
  const waitingPortIn = b.containers.length - totalPortIn;

  // What we know happened, newest first. (Full change history is not stored yet.)
  const activity = [
    ...b.containers.map((c) => ({
      at: c.updatedAt, icon: PackageOpen,
      text: <><b className="font-medium">{c.outBy?.name || 'Someone'}</b> released <span className="font-mono">{c.containerNo}</span> ({c.size}{c.containerType})</>,
    })),
    ...b.containers.filter((c) => c.portInDate).map((c) => ({
      at: c.portInDate, dateOnly: 1, icon: ArrowDownToLine,
      text: <><b className="font-medium">{c.portInBy?.name || 'Someone'}</b> ported in <span className="font-mono">{c.containerNo}</span></>,
    })),
    ...b.containers.filter((c) => c.sailDate).map((c) => ({
      at: c.sailDate, dateOnly: 2, icon: Sailboat,
      text: <><span className="font-mono">{c.containerNo}</span> sailed{c.sailVoyage ? ` (voyage ${c.sailVoyage})` : ''} · marked by <b className="font-medium">{c.sailBy?.name || 'someone'}</b></>,
    })),
    b.updatedAt && b.updatedBy && String(b.updatedAt) !== String(b.createdAt)
      ? { at: b.updatedAt, icon: Pencil, text: <><b className="font-medium">{b.updatedBy.name}</b> last changed the booking</> }
      : null,
    { at: b.createdAt, icon: FilePlus2, text: <><b className="font-medium">{b.createdBy?.name || 'Someone'}</b> created the booking</> },
  ]
    .filter(Boolean)
    // Port In / Sailed have a day but no time: sort them at the end of that day, Sailed above Ported in.
    .sort((x, y) => sortTime(y) - sortTime(x));

  return (
    <div className="space-y-6">
      <Link to={BOOKING_BASE} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-link">
        <ArrowLeft className="h-4 w-4" /> All bookings
      </Link>

      <PageHeader
        title="Booking"
        highlightedText={<span className="font-mono">{b.bookingNo}</span>}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusPill status={b.status} />
            <span>{b.bookingParty?.partyName || '—'} · booked {fmtDate(b.bookingDate)}</span>
          </span>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => navigate(`${BOOKING_BASE}/${b._id}`)}><Pencil className="h-4 w-4" /> Edit booking</Button>
            {hasDepot && b.status !== 'Cancelled' && (
              <Button variant="outline" onClick={() => navigate(`${DEPOT_OUT}?booking=${b._id}`)}>
                <PackageOpen className="h-4 w-4" /> Depot Out
              </Button>
            )}
            {waitingPortIn > 0 && (
              <Button variant="outline" onClick={() => navigate(`${PORT_IN}?booking=${b._id}`)}>
                <ArrowDownToLine className="h-4 w-4" /> Port IN
              </Button>
            )}
            <Button variant="outline" onClick={toPdf} disabled={makingPdf}>
              {makingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} CRO PDF
            </Button>
          </div>
        }
      />
      <p className="-mt-3 text-xs text-muted-foreground">
        DO No <span className="font-mono">{b.doNo || '—'}</span> · Ref No <span className="font-mono">{b.refNo || '—'}</span>
        {b.portnetRefNo ? <> · Portnet <span className="font-mono">{b.portnetRefNo}</span></> : null}
      </p>

      {b.steps && <StepBar booking={b} onCro={toPdf} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Containers out"
          value={b.status === 'Cancelled' ? '—' : `${totalOut} / ${totalQty}`}
          description={b.status === 'Cancelled' ? 'Booking cancelled' : [totalQty - totalOut > 0 ? `${totalQty - totalOut} still in the depot` : 'All out of the depot', totalOut ? `${totalPortIn} ported in · ${totalSailed} sailed` : ''].filter(Boolean).join(' · ')}
          icon={Boxes}
          colorClass={b.status !== 'Cancelled' && totalQty > 0 && totalOut === totalQty ? 'success' : 'primary'}
        />
        <StatsCard title="DO validity" value={b.doValidity ? fmtDate(b.doValidity) : ''} valueClassName="whitespace-nowrap font-sans text-xl font-medium" icon={CalendarCheck} colorClass="info" />
        <StatsCard title="Salesperson" value={b.salesperson?.name} valueClassName="truncate font-sans text-xl font-medium" icon={UserRound} colorClass="warning" />
        <StatsCard title="Rate agreed by" value={b.rateAgreedBy?.name} valueClassName="truncate font-sans text-xl font-medium" icon={BadgeIndianRupee} colorClass="success" />
      </div>

      {/* Route */}
      <SectionCard title="Route" description="From the place of receipt to the final destination." icon={MapPin} iconColor="info" contentClassName="overflow-x-auto">
        <RouteStrip booking={b} />
      </SectionCard>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Container lines */}
        <div className="space-y-4 xl:col-span-2">
          {b.lines.map((l) => {
            const out = byLine(l._id);
            return (
              <SectionCard
                key={l._id}
                title={`Line ${l.no}: ${l.quantity} × ${l.size}${l.containerType} ${l.containerStatus || ''}`}
                description={[l.vessel?.vesselName, l.voyage].filter(Boolean).join(' / ') || undefined}
                icon={Ship}
                iconColor="success"
                contentClassName="space-y-4"
                action={b.status !== 'Cancelled' && <ContainerBlocks quantity={l.quantity} out={l.outCount} />}
              >
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <Fact label="Vessel / Voyage">{l.vessel?.vesselName}{l.voyage ? ` / ${l.voyage}` : ''}</Fact>
                    <Fact label="Depot">{l.depotId?.name}</Fact>
                    <Fact label="ETD">{fmtDate(l.etd)}</Fact>
                    <Fact label="Cut-off">{l.cutOffDate ? `${fmtDate(l.cutOffDate)} ${l.cutOffTime || ''}` : ''}</Fact>
                    <Fact label="Commodity">{l.commodity}{l.commodityDescription ? ` – ${l.commodityDescription}` : ''}</Fact>
                    <Fact label="Carrier">{l.carrierId?.name}</Fact>
                    <Fact label="Freight / container">{l.freightPerCont ? `${l.currency || ''} ${l.freightPerCont}` : ''}</Fact>
                    <Fact label="Line">{l.containerLine}</Fact>
                  </div>
                  {out.length > 0 && (
                    <div>
                      <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Containers out</div>
                      <div className="flex flex-wrap gap-2">
                        {out.map((c) => (
                          <div key={c._id} className="rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-xs">
                            <div className="font-mono text-sm font-semibold text-foreground">{c.containerNo}</div>
                            <div className="text-muted-foreground">Out {fmtDate(c.outDate)} · by {c.outBy?.name || '—'}</div>
                            {(c.portInDate || c.sailDate) && (
                              <div className="mt-0.5 font-medium text-foreground/80">
                                {c.portInDate && <>Port In {fmtDate(c.portInDate)}</>}
                                {c.sailDate && <> · Sailed {fmtDate(c.sailDate)}</>}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </SectionCard>
            );
          })}
          {!b.lines.length && (
            <Card className="rounded-xl"><EmptyState icon={Ship}>This booking has no container lines.</EmptyState></Card>
          )}
        </div>

        {/* Side: other details + activity */}
        <div className="space-y-4">
          <SectionCard title="Other details" icon={Info} contentClassName="grid grid-cols-2 gap-4">
              <Fact label="Paymode">{b.paymode}</Fact>
              <Fact label="Detn. tariff">{b.detnTariff}</Fact>
              <Fact label="Attention" className="col-span-2">{b.attention}</Fact>
              <Fact label="Delivery agent" className="col-span-2">{b.deliveryAgent?.agentName}</Fact>
              {b.statusRemarks && <Fact label="Status remarks" className="col-span-2">{b.statusRemarks}</Fact>}
          </SectionCard>

          <SectionCard
            title={`Bills of Lading (${b.bls?.length || 0})`}
            icon={ScrollText}
            iconColor="success"
            action={
              <Link to={`${SPLIT_BASE}?booking=${b._id}`} className="text-sm font-medium text-link hover:underline">
                Split or Merge BL
              </Link>
            }
          >
            {b.bls?.length ? (
              <ul className="divide-y divide-border/60">
                {b.bls.map((bl) => (
                  <li key={bl._id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <Link to={`${BL_BASE}/${bl._id}`} className="font-mono text-sm font-semibold text-link hover:underline">{bl.blNo}</Link>
                      <span className="block text-xs text-muted-foreground">
                        {bl.containers.length} container(s){bl.actBlNo && ` · Act ${bl.actBlNo}`}
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <BlTypeBadge type={bl.blType} />
                      <HoldBadge hold={bl.holdStatus} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No BL yet.{' '}
                {b.containers?.length ? 'Make one on Split or Merge BL.' : 'Take containers out at Container Depot Out first.'}
              </p>
            )}
          </SectionCard>

          <SectionCard title="Activity" description="Newest first." icon={History} iconColor="warning">
              <ol className="relative space-y-4 border-l border-sand-300 pl-5">
                {activity.map((a, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[29px] flex h-6 w-6 items-center justify-center rounded-full bg-surface text-link ring-1 ring-sand-300">
                      <a.icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-sm text-foreground/90">{a.text}</div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarClock className="h-3 w-3" /> {a.dateOnly ? fmtDate(a.at) : fmtDateTime(a.at)}
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-4 flex items-start gap-1.5 text-xs text-muted-foreground">
                <UserRound className="mt-0.5 h-3 w-3 shrink-0" /> Shows who created the booking, who last changed it, and who released, ported in and sailed each container that is out now.
              </p>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
