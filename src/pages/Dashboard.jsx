import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, Boxes, CalendarCheck, CheckCircle2, Clock, PackageOpen, Plus, TrendingUp, Truck, Warehouse,
} from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { StatusPill } from '@/components/ui/badge';
import EmptyState from '@/components/ui/empty-state';
import ContainerBlocks from '@/components/ContainerBlocks';
import PageHeader from '@/components/dashboard/PageHeader';
import StatsCard from '@/components/dashboard/StatsCard';
import SectionCard from '@/components/dashboard/SectionCard';
import BackupNotice from '@/components/dashboard/BackupNotice';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';

const BOOKINGS = '/export/booking-shipment';
const DEPOT_OUT = '/export/container-depot-out';

/** The user's own calendar date as YYYY-MM-DD (so "today" is right in every time zone). */
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

/** "Today", "Tomorrow" or the date. */
function cutOffDay(value, today) {
  const d = String(value).slice(0, 10);
  if (d === today) return 'Today';
  const t = new Date(`${today}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  if (d === t.toISOString().slice(0, 10)) return 'Tomorrow';
  return fmtDate(value);
}

function timeAgo(value) {
  const mins = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

// Chart colours come straight from the page's colour list, so they follow light and dark mode by themselves.
const C = {
  primary: 'hsl(var(--primary))',
  card: 'hsl(var(--card))',
  border: 'hsl(var(--border))',
  muted: 'hsl(var(--muted))',
  tick: 'hsl(var(--muted-foreground))',
  success: 'rgb(var(--c-success))',
  warning: 'rgb(var(--c-warning))',
  error: 'rgb(var(--c-error))',
};
const AXIS_TICK = { fill: C.tick, fontSize: 12 };

const STATUS_BARS = [
  { status: 'Pending', color: C.warning },
  { status: 'Done', color: C.success },
  { status: 'Cancelled', color: C.error },
];

/** Hover box for the area chart (copied from the reference). */
function AreaTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-card/95 p-4 shadow-xl backdrop-blur-sm">
      <div className="flex flex-col gap-2.5">
        <p className="border-b pb-2 text-sm font-semibold text-foreground">{label}</p>
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.stroke }} />
              <p className="text-sm text-muted-foreground">Bookings</p>
            </div>
            <span className="font-semibold text-foreground">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Hover box for the status bar chart (copied from the reference). */
function BarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border bg-card/95 p-4 shadow-xl backdrop-blur-sm">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-foreground">{row.status}</p>
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} />
          <p className="text-sm text-muted-foreground">
            Bookings: <span className="font-semibold text-foreground">{payload[0].value}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-[1600px] animate-fade-in space-y-8" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-96" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [statusCounts, setStatusCounts] = useState(null);
  const [error, setError] = useState('');
  const today = localToday();

  useEffect(() => {
    http
      .get('/dashboard/stats', { params: { today } })
      .then((r) => setStats(r.data))
      .catch((err) => setError(apiError(err, 'Could not load dashboard')));
    // Booking counts by status (the same numbers as the chips on the booking list).
    http
      .get('/bookings', { params: { limit: 1 } })
      .then((r) => setStatusCounts(r.data.statusCounts || {}))
      .catch(() => setStatusCounts({}));
  }, [today]);

  if (!stats && !error) return <DashboardSkeleton />;

  const firstName = (user?.name || '').trim().split(/\s+/)[0] || 'there';
  const attention = stats?.needsAttention || [];
  const depots = stats?.stockByDepot || [];
  const recentOut = stats?.recentDepotOut || [];
  const chart = stats?.bookingsByMonth || [];
  const statusData = STATUS_BARS.map((s) => ({ ...s, count: statusCounts?.[s.status] || 0 }));

  return (
    <div className="mx-auto max-w-[1600px] animate-fade-in space-y-8">
      {error && <div className="rounded-xl border border-error/30 bg-error/10 px-4 py-2 text-sm text-error">{error}</div>}
      <BackupNotice />

      <PageHeader
        title={`${greeting()},`}
        highlightedText={firstName}
        description="Here's what's happening at FIVEM today."
        action={
          <div className="flex gap-2">
            <Button onClick={() => navigate(`${BOOKINGS}/new`)}><Plus className="h-4 w-4" /> New booking</Button>
            <Button variant="outline" onClick={() => navigate(DEPOT_OUT)}><PackageOpen className="h-4 w-4" /> Depot Out</Button>
          </div>
        }
      />

      {/* Number cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Pending bookings" value={stats?.pendingBookings} description="Waiting for action"
          icon={Clock} colorClass="warning" to={`${BOOKINGS}?status=Pending`} />
        <StatsCard title="Bookings this month" value={stats?.bookingsThisMonth}
          description={stats ? `Last month: ${stats.bookingsLastMonth}` : null} icon={CalendarCheck} colorClass="primary" to={BOOKINGS} />
        <StatsCard title="Containers available" value={stats?.containersAvailable}
          description={stats ? `In ${stats.depotsWithStock} depot${stats.depotsWithStock === 1 ? '' : 's'}` : null}
          icon={Boxes} colorClass="success" to="/masters/containers" />
        <StatsCard title="Out this month" value={stats?.outThisMonth} description="Taken out of the depot"
          icon={Truck} colorClass="info" to={DEPOT_OUT} />
      </div>

      {/* Needs attention + stock by depot */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <SectionCard
          className="xl:col-span-3"
          title="Needs attention"
          description="Cut-off today or tomorrow, containers not all out"
          icon={AlertTriangle}
          iconColor="warning"
          contentClassName="px-0 py-2"
        >
          {attention.length ? (
            <ul className="divide-y divide-border/60">
              {attention.map((a) => (
                <li key={`${a.bookingId}-${a.line}-${a.cutOffDate}`}>
                  <button
                    type="button"
                    onClick={() => navigate(`${DEPOT_OUT}?booking=${a.bookingId}`)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-3 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">
                        <span className="font-mono">{a.bookingNo}</span> · {a.client}
                      </div>
                      <div className={cn('text-xs', cutOffDay(a.cutOffDate, today) === 'Today' ? 'font-medium text-error' : 'text-muted-foreground')}>
                        Cut-off {cutOffDay(a.cutOffDate, today)}{a.cutOffTime ? ` ${a.cutOffTime}` : ''}
                      </div>
                    </div>
                    <ContainerBlocks label={a.line.split(' × ')[1]} quantity={a.quantity} out={a.out} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCircle2} title="All clear">
              No cut-offs today or tomorrow are waiting on containers.
            </EmptyState>
          )}
          {stats?.needsAttentionTotal > attention.length && (
            <p className="px-6 py-2 text-xs text-muted-foreground">
              Showing {attention.length} of {stats.needsAttentionTotal}.
            </p>
          )}
        </SectionCard>

        <SectionCard
          className="xl:col-span-2"
          title="Container stock"
          description="Available and out, by depot"
          icon={Warehouse}
          iconColor="success"
        >
          {depots.length ? (
            <div className="space-y-4">
              {depots.map((d) => {
                const total = d.available + d.out || 1;
                return (
                  <div key={d.depotId}>
                    <div className="mb-1 flex justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground" title={d.name}>{d.name}</span>
                      <span className="shrink-0 text-muted-foreground">{d.available} available · {d.out} out</span>
                    </div>
                    <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                      <div className="bg-success" style={{ width: `${(d.available / total) * 100}%` }} />
                      <div className="bg-primary" style={{ width: `${(d.out / total) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <div className="flex gap-4 pt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" /> Available</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> Out</span>
              </div>
            </div>
          ) : (
            <EmptyState icon={Warehouse}>No containers in Container Master yet.</EmptyState>
          )}
        </SectionCard>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Bookings per month" description="New bookings over the last six months" icon={TrendingUp} iconColor="primary">
          <div className="mb-5 flex items-center gap-6 border-b border-border/50 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="h-3 w-3 rounded-full bg-primary" />
              <span className="text-xs font-medium text-muted-foreground">Bookings</span>
            </div>
          </div>
          <div className="h-[280px] sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart} margin={{ top: 10, right: 24, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="bookingsGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={C.primary} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={C.primary} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="month" interval={0} tick={AXIS_TICK} axisLine={false} tickLine={false} dy={10} />
                <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} domain={[0, 'auto']} />
                <Tooltip content={<AreaTooltip />} cursor={{ stroke: C.border, strokeWidth: 1 }} />
                <Area
                  type="monotone"
                  dataKey="bookings"
                  stroke={C.primary}
                  strokeWidth={3}
                  fill="url(#bookingsGradient)"
                  dot={{ fill: C.primary, strokeWidth: 2, r: 5, stroke: C.card }}
                  activeDot={{ r: 7, strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Booking status" description="All bookings by where they stand" icon={Activity} iconColor="info">
          <div className="h-[280px] sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="status" tick={AXIS_TICK} axisLine={false} tickLine={false} dy={10} />
                <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <Tooltip content={<BarTooltip />} cursor={{ fill: C.muted, opacity: 0.4 }} />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={70}>
                  {statusData.map((s) => <Cell key={s.status} fill={s.color} opacity={0.9} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-5 border-t border-border/50 pt-5">
            <div className="grid grid-cols-3 gap-3">
              {statusData.map((s) => (
                <button
                  key={s.status}
                  type="button"
                  onClick={() => navigate(`${BOOKINGS}?status=${s.status}`)}
                  className="flex flex-col items-center gap-1.5 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  title={`Open ${s.status} bookings`}
                >
                  <div className="h-2 w-full rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="text-[11px] font-medium text-muted-foreground">{s.status} · {s.count}</span>
                </button>
              ))}
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Recent bookings + recent depot out */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <SectionCard
          className="xl:col-span-3"
          title="Recent bookings"
          description="The latest five bookings"
          icon={CalendarCheck}
          iconColor="primary"
          contentClassName="p-0"
          action={<Link to={BOOKINGS} className="text-xs font-medium text-link hover:underline">View all</Link>}
        >
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  <TH>Booking</TH>
                  <TH>Client</TH>
                  <TH>POL → POD</TH>
                  <TH>Containers</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <TBody>
                {stats?.recentBookings?.length ? (
                  stats.recentBookings.map((b) => (
                    <TR key={b._id} className="cursor-pointer" onClick={() => navigate(`${BOOKINGS}/${b._id}/view`)}>
                      <TD>
                        <div className="font-mono font-medium">{b.bookingNo}</div>
                        <div className="whitespace-nowrap text-xs text-muted-foreground">{fmtDate(b.date)}</div>
                      </TD>
                      <TD>{b.client}</TD>
                      <TD className="min-w-[8rem] whitespace-normal text-xs">{b.pol} → {b.pod}</TD>
                      <TD className="whitespace-nowrap text-xs">
                        {b.status === 'Cancelled' ? '—' : `${b.out} of ${b.containers} out`}
                      </TD>
                      <TD><StatusPill status={b.status} /></TD>
                    </TR>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <EmptyState icon={CalendarCheck}>No bookings yet. Click New booking to create one.</EmptyState>
                    </td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
        </SectionCard>

        <SectionCard
          className="xl:col-span-2"
          title="Recent Depot Out"
          description="Containers just released"
          icon={PackageOpen}
          iconColor="info"
          contentClassName="px-0 py-2"
          action={<Link to={DEPOT_OUT} className="text-xs font-medium text-link hover:underline">Open</Link>}
        >
          {recentOut.length ? (
            <ul className="divide-y divide-border/60">
              {recentOut.map((c) => (
                <li key={c._id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 text-sm">
                  <span>
                    <span className="font-medium text-foreground">{c.by}</span> released{' '}
                    <span className="font-mono">{c.containerNo}</span>{' '}
                    <span className="text-xs text-muted-foreground">({c.sizeType})</span> for{' '}
                    {c.bookingId ? (
                      <button type="button" className="font-mono text-link hover:underline" onClick={() => navigate(`${DEPOT_OUT}?booking=${c.bookingId}`)}>
                        {c.bookingNo}
                      </button>
                    ) : c.bookingNo}
                  </span>
                  <span className="text-xs text-muted-foreground">{timeAgo(c.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={PackageOpen}>No containers are out of the depot right now.</EmptyState>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
