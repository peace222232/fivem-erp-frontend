import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, FileText, Users, Ship } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { StatusPill } from '@/components/ui/badge';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import EmptyState from '@/components/ui/empty-state';

const KPIS = [
  { key: 'totalBookings', label: 'Total Bookings', icon: CalendarCheck, tone: 'bg-sky-100 text-sky-700' },
  { key: 'activeBLs', label: 'Active BLs', icon: FileText, tone: 'bg-indigo-100 text-indigo-700' },
  { key: 'totalCustomers', label: 'Total Customers', icon: Users, tone: 'bg-emerald-100 text-emerald-700', to: '/masters/clients' },
  { key: 'totalVessels', label: 'Total Vessels', icon: Ship, tone: 'bg-amber-100 text-amber-700', to: '/masters/vessels' },
];

function KpiCard({ kpi, value }) {
  const body = (
    <Card className="flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
      <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${kpi.tone}`}>
        <kpi.icon className="h-6 w-6" />
      </div>
      <div>
        <div className="text-sm text-muted-foreground">{kpi.label}</div>
        <div className="text-2xl font-semibold tabular-nums">{value ?? '—'}</div>
      </div>
    </Card>
  );
  return kpi.to ? <Link to={kpi.to}>{body}</Link> : body;
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    http
      .get('/dashboard/stats')
      .then((r) => setStats(r.data))
      .catch((err) => setError(apiError(err, 'Could not load dashboard')));
  }, []);

  return (
    <div className="space-y-6">
      {error && <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((k) => <KpiCard key={k.key} kpi={k} value={stats?.[k.key]} />)}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Recent Bookings</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <THead>
                <tr>
                  <TH>Booking No</TH>
                  <TH>Date</TH>
                  <TH>Client</TH>
                  <TH>POL → POD</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <TBody>
                {stats?.recentBookings?.length ? (
                  stats.recentBookings.map((b) => (
                    <TR key={b._id}>
                      <TD>{b.bookingNo}</TD>
                      <TD>{new Date(b.date).toLocaleDateString('en-IN')}</TD>
                      <TD>{b.client}</TD>
                      <TD>{b.pol} → {b.pod}</TD>
                      <TD><StatusPill status={b.status} /></TD>
                    </TR>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <EmptyState icon={CalendarCheck}>
                      No bookings yet. Create one in Export → Booking Shipment.
                      </EmptyState>
                    </td>
                  </tr>
                )}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Bookings – last 6 months</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.bookingsByMonth || []} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} domain={[0, 'auto']} />
                  <Tooltip cursor={{ fill: '#f1f5f9' }} />
                  <Bar dataKey="bookings" name="Bookings" fill="#185FA5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
