import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Anchor, ArrowLeft, CalendarClock, FilePlus2, FileText, History, Loader2, MapPin, PackageOpen, Pencil, Ship, UserRound,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

const DEPOT_OUT = '/export/container-depot-out';

const Fact = ({ label, children, className }) => (
  <div className={className}>
    <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
    <div className="mt-0.5 text-sm font-medium text-brand-900">{children || '—'}</div>
  </div>
);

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
                s.main ? 'bg-brand-600 text-white ring-brand-50' : 'bg-white text-brand-600 ring-sand-100 border border-brand-200'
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

  const toPdf = async () => {
    setMakingPdf(true);
    try {
      await downloadCro([id]);
      toast.success('CRO downloaded');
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
      <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading booking…
      </p>
    );
  }

  const totalQty = b.lines.reduce((s, l) => s + (l.quantity || 0), 0);
  const totalOut = b.lines.reduce((s, l) => s + (l.outCount || 0), 0);
  const hasDepot = b.lines.some((l) => l.depotId);
  const byLine = (lineId) => b.containers.filter((c) => String(c.bookingLine) === String(lineId));

  // What we know happened, newest first. (Full change history is not stored yet.)
  const activity = [
    ...b.containers.map((c) => ({
      at: c.updatedAt, icon: PackageOpen,
      text: <><b className="font-medium">{c.outBy?.name || 'Someone'}</b> released <span className="font-mono">{c.containerNo}</span> ({c.size}{c.containerType})</>,
    })),
    b.updatedAt && b.updatedBy && String(b.updatedAt) !== String(b.createdAt)
      ? { at: b.updatedAt, icon: Pencil, text: <><b className="font-medium">{b.updatedBy.name}</b> last changed the booking</> }
      : null,
    { at: b.createdAt, icon: FilePlus2, text: <><b className="font-medium">{b.createdBy?.name || 'Someone'}</b> created the booking</> },
  ]
    .filter(Boolean)
    .sort((x, y) => new Date(y.at) - new Date(x.at));

  return (
    <div className="space-y-6">
      <Link to={BOOKING_BASE} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> All bookings
      </Link>

      {/* Header */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-3xl text-brand-900">Booking <span className="font-mono">{b.bookingNo}</span></h2>
              <StatusPill status={b.status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {b.bookingParty?.partyName || '—'} · booked {fmtDate(b.bookingDate)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              DO No <span className="font-mono">{b.doNo || '—'}</span> · Ref No <span className="font-mono">{b.refNo || '—'}</span>
              {b.portnetRefNo ? <> · Portnet <span className="font-mono">{b.portnetRefNo}</span></> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => navigate(`${BOOKING_BASE}/${b._id}`)}><Pencil className="h-4 w-4" /> Edit booking</Button>
            {hasDepot && b.status !== 'Cancelled' && (
              <Button variant="outline" onClick={() => navigate(`${DEPOT_OUT}?booking=${b._id}`)}>
                <PackageOpen className="h-4 w-4" /> Depot Out
              </Button>
            )}
            <Button variant="outline" onClick={toPdf} disabled={makingPdf}>
              {makingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} CRO PDF
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 border-t bg-sand-50 px-6 py-4 md:grid-cols-4">
          <Fact label="Containers out">
            {b.status === 'Cancelled' ? '—' : `${totalOut} of ${totalQty}`}
          </Fact>
          <Fact label="DO validity">{fmtDate(b.doValidity)}</Fact>
          <Fact label="Salesperson">{b.salesperson?.name}</Fact>
          <Fact label="Rate agreed by">{b.rateAgreedBy?.name}</Fact>
        </div>
      </Card>

      {/* Route */}
      <Card>
        <CardHeader><CardTitle>Route</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <RouteStrip booking={b} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Container lines */}
        <div className="space-y-4 xl:col-span-2">
          {b.lines.map((l) => {
            const out = byLine(l._id);
            return (
              <Card key={l._id}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                  <CardTitle className="flex items-center gap-2">
                    <Ship className="h-4 w-4 text-brand-600" />
                    Line {l.no}: {l.quantity} × {l.size}{l.containerType} {l.containerStatus}
                  </CardTitle>
                  {b.status !== 'Cancelled' && <ContainerBlocks quantity={l.quantity} out={l.outCount} />}
                </CardHeader>
                <CardContent className="space-y-4">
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
                      <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-500">Containers out</div>
                      <div className="flex flex-wrap gap-2">
                        {out.map((c) => (
                          <div key={c._id} className="rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2 text-xs">
                            <div className="font-mono text-sm font-semibold text-brand-900">{c.containerNo}</div>
                            <div className="text-slate-600">Out {fmtDate(c.outDate)} · by {c.outBy?.name || '—'}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
          {!b.lines.length && (
            <Card><EmptyState icon={Ship}>This booking has no container lines.</EmptyState></Card>
          )}
        </div>

        {/* Side: other details + activity */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Other details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <Fact label="Paymode">{b.paymode}</Fact>
              <Fact label="Detn. tariff">{b.detnTariff}</Fact>
              <Fact label="Attention" className="col-span-2">{b.attention}</Fact>
              <Fact label="Delivery agent" className="col-span-2">{b.deliveryAgent?.agentName}</Fact>
              {b.statusRemarks && <Fact label="Status remarks" className="col-span-2">{b.statusRemarks}</Fact>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-4 w-4 text-brand-600" /> Activity</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l border-sand-300 pl-5">
                {activity.map((a, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[29px] flex h-6 w-6 items-center justify-center rounded-full bg-white text-brand-600 ring-1 ring-sand-300">
                      <a.icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="text-sm text-slate-700">{a.text}</div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarClock className="h-3 w-3" /> {fmtDateTime(a.at)}
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-4 flex items-start gap-1.5 text-xs text-muted-foreground">
                <UserRound className="mt-0.5 h-3 w-3 shrink-0" /> Shows who created the booking, who last changed it, and who released each container that is out now.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
