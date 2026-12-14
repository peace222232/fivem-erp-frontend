import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Boxes, CalendarCheck, CheckCircle2, Clock, PackageOpen, Plus, Truck, Warehouse,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '@/lib/theme';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { StatusPill } from '@/components/ui/badge';
import EmptyState from '@/components/ui/empty-state';
import ContainerBlocks from '@/components/ContainerBlocks';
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

function Kpi({ icon: Icon, tone, label, value, note, noteTone, to }) {
  const body = (
    <Card className="flex h-full items-start gap-4 p-5 transition-shadow hover:shadow-md">
      <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', tone)}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="text-2xl font-semibold tabular-nums text-brand-900">{value ?? '—'}</div>
        {note && <div className={cn('mt-0.5 text-xs', noteTone || 'text-muted-foreground')}>{note}</div>}
      </div>
    </Card>
  );
  return to ? <Link to={to} className="block">{body}</Link> : body;
}

// Chart colours for each look (the chart draws in SVG, so it can't read the page's colour list).
const CHART = {
  light: {
    grid: '#E8E8E6', tick: '#5F6469', cursor: '#F2F2F0', current: '#D9BE5C', bar: '#E4D498',
    tooltip: { backgroundColor: '#FFFFFF', border: '1px solid #E8E8E6', borderRadius: 8, color: '#0B0B0B' },
    item: { color: '#0B0B0B' },
  },
  dark: {
    grid: '#3A3A3A', tick: '#CACACA', cursor: '#303030', current: '#E4D498', bar: '#8C7F4E',
    tooltip: { backgroundColor: '#262626', border: '1px solid #3A3A3A', borderRadius: 8, color: '#FCFCFC' },
    item: { color: '#FCFCFC' },
  },
};

export default function Dashboard() {
  const { user } = useAuth();
  const chartColors = CHART[useTheme()];
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const today = localToday();

  useEffect(() => {
    http
      .get('/dashboard/stats', { params: { today } })
      .then((r) => setStats(r.data))
      .catch((err) => setError(apiError(err, 'Could not load dashboard')));
  }, [today]);

  const firstName = (user?.name || '').trim().split(/\s+/)[0] || 'there';
  const thisMonth = stats?.bookingsThisMonth;
  const lastMonth = stats?.bookingsLastMonth;
  const monthNote = stats ? `Last month: ${lastMonth}` : null;
  const attention = stats?.needsAttention || [];
  const depots = stats?.stockByDepot || [];
  const recentOut = stats?.recentDepotOut || [];
  const chart = (stats?.bookingsByMonth || []).map((m, i, all) => ({ ...m, current: i === all.length - 1 }));

  return (
    <div className="space-y-6">
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl text-brand-900 sm:text-3xl">
            {greeting()}, <span className="text-link">{firstName}</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Here&apos;s what&apos;s happening at FIVEM today.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => navigate(`${BOOKINGS}/new`)}><Plus className="h-4 w-4" /> New booking</Button>
          <Button variant="outline" onClick={() => navigate(DEPOT_OUT)}><PackageOpen className="h-4 w-4" /> Depot Out</Button>
        </div>
      </div>

      {/* Number cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={Clock} tone="bg-amber-50 text-amber-700" label="Pending bookings" value={stats?.pendingBookings}
          note="Waiting for action" to={`${BOOKINGS}?status=Pending`} />
        <Kpi icon={CalendarCheck} tone="bg-brand-50 text-link-strong" label="Bookings this month" value={thisMonth}
          note={monthNote} to={BOOKINGS} />
        <Kpi icon={Boxes} tone="bg-emerald-50 text-emerald-700" label="Containers available" value={stats?.containersAvailable}
          note={stats ? `In ${stats.depotsWithStock} depot${stats.depotsWithStock === 1 ? '' : 's'}` : null} to="/masters/containers" />
        <Kpi icon={Truck} tone="bg-coral-50 text-coral-600" label="Out this month" value={stats?.outThisMonth}
          note="Taken out of the depot" to={DEPOT_OUT} />
      </div>

      {/* Needs attention + stock by depot */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Needs attention
            </CardTitle>
            <span className="text-xs text-muted-foreground">Cut-off today or tomorrow, containers not all out</span>
          </CardHeader>
          <CardContent className="px-0 pb-2">
            {attention.length ? (
              <ul className="divide-y divide-sand-200">
                {attention.map((a) => (
                  <li key={`${a.bookingId}-${a.line}-${a.cutOffDate}`}>
                    <button
                      type="button"
                      onClick={() => navigate(`${DEPOT_OUT}?booking=${a.bookingId}`)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-3 text-left hover:bg-sand-50"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-brand-900">
                          <span className="font-mono">{a.bookingNo}</span> · {a.client}
                        </div>
                        <div className={cn('text-xs', cutOffDay(a.cutOffDate, today) === 'Today' ? 'font-medium text-red-600' : 'text-muted-foreground')}>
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
              <p className="px-6 pt-2 text-xs text-muted-foreground">
                Showing {attention.length} of {stats.needsAttentionTotal}.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Container stock by depot</CardTitle>
          </CardHeader>
          <CardContent>
            {depots.length ? (
              <div className="space-y-4">
                {depots.map((d) => {
                  const total = d.available + d.out || 1;
                  return (
                    <div key={d.depotId}>
                      <div className="mb-1 flex justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-brand-900" title={d.name}>{d.name}</span>
                        <span className="shrink-0 text-muted-foreground">{d.available} available · {d.out} out</span>
                      </div>
                      <div className="flex h-2 overflow-hidden rounded-full bg-sand-200">
                        <div className="bg-emerald-500" style={{ width: `${(d.available / total) * 100}%` }} />
                        <div className="bg-brand-600" style={{ width: `${(d.out / total) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
                <div className="flex gap-4 pt-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Available</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-600" /> Out</span>
                </div>
              </div>
            ) : (
              <EmptyState icon={Warehouse}>No containers in Container Master yet.</EmptyState>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent bookings + chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Recent bookings</CardTitle>
            <Link to={BOOKINGS} className="text-xs font-medium text-link hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="px-0">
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
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Bookings per month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartColors.grid} />
                  <XAxis dataKey="month" interval={0} tick={{ fontSize: 12, fill: chartColors.tick }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: chartColors.tick }} tickLine={false} axisLine={false} domain={[0, 'auto']} />
                  <Tooltip cursor={{ fill: chartColors.cursor }} contentStyle={chartColors.tooltip} itemStyle={chartColors.item} />
                  <Bar dataKey="bookings" name="Bookings" radius={[6, 6, 0, 0]}>
                    {chart.map((m) => <Cell key={m.month} fill={m.current ? chartColors.current : chartColors.bar} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent depot out */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Recent Depot Out</CardTitle>
          <Link to={DEPOT_OUT} className="text-xs font-medium text-link hover:underline">Open Depot Out</Link>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {recentOut.length ? (
            <ul className="divide-y divide-sand-200">
              {recentOut.map((c) => (
                <li key={c._id} className="flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 text-sm">
                  <span>
                    <span className="font-medium text-brand-900">{c.by}</span> released{' '}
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
        </CardContent>
      </Card>
    </div>
  );
}
