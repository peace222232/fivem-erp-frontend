import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

// Shared by Transhipment → T/S Vessel Arrived and T/S Vessel Sailing.

export const ROUTE = [
  ['icdFrom', 'ICD From'],
  ['pol', 'POL'],
  ['ts1', 'T/S 1'],
  ['ts2', 'T/S 2'],
  ['ts3', 'T/S 3'],
  ['fpod', 'FPOD'],
  ['icdTo', 'ICD To'],
];

export const mono = (r) => <span className="font-mono font-semibold">{r.containerNo}</span>;
export const sizeOf = (r) => `${r.size}${r.containerType}`;

/** The booking number; a link when the booking is in the branch open now, else "(Mumbai)" after it. */
export function BookingNo({ row }) {
  const { branch } = useAuth();
  if (row.from === branch?.code) {
    return (
      <Link to={`/export/booking-shipment/${row.booking}/view`} onClick={(e) => e.stopPropagation()} className="font-mono text-link hover:underline">
        {row.bookingNo}
      </Link>
    );
  }
  return (
    <span className="whitespace-nowrap">
      <span className="font-mono">{row.bookingNo}</span> <span className="text-xs text-muted-foreground">({row.fromName})</span>
    </span>
  );
}

/** The route boxes of the bookings on the chosen voyage. */
export function RouteBoxes({ route, bookings }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-4 xl:grid-cols-7">
        {ROUTE.map(([key, label]) => (
          <div key={key} className="min-w-0">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
            <div className="text-sm font-medium text-slate-800" title={route?.[key] || ''}>{route?.[key] || '—'}</div>
          </div>
        ))}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        <MapPin className="h-4 w-4" /> Route from the bookings on this voyage: {bookings?.join(', ') || '—'}
      </p>
    </div>
  );
}
