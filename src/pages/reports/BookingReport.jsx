import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, FileDown, RefreshCw, Search } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { todayISO } from '@/lib/booking';
import { bookingExcel, monthStart } from '@/lib/reports';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';

const th = 'px-3 whitespace-nowrap';
const td = 'px-3 py-1.5 text-[13px] whitespace-nowrap';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300 dark:text-slate-600">—</span>;
const none = (t) => <span className="italic text-muted-foreground">{t}</span>;

/** Reports → Booking Report: per Line (carrier) and depot, containers booked, picked and still to pick in this branch. */
export default function BookingReport() {
  const toast = useToast();
  const { name: branchName } = useBranch();
  const [from, setFrom] = useState(() => monthStart(todayISO()));
  const [to, setTo] = useState(() => todayISO());
  const [carrier, setCarrier] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await http.get('/reports/bookings', { params: { from: from || undefined, to: to || undefined, carrier: carrier || undefined } }).then((r) => r.data));
    } catch (err) {
      setData(null);
      setError(apiError(err, 'Could not load the booking report'));
    } finally {
      setLoading(false);
    }
  }, [from, to, carrier]);

  useEffect(() => {
    load();
  }, [load]);

  const lineLabel = carrier === 'none' ? 'No Line' : carrier ? data?.carriers.find((c) => c.value === carrier)?.label || 'Line' : '-ALL LINE-';
  const exportExcel = async () => {
    try {
      await bookingExcel(data, { from, to, lineLabel });
    } catch (err) {
      toast.error(apiError(err, 'Could not make the Excel file'));
    }
  };
  const rows = data?.rows || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking"
        highlightedText="Report"
        description={`Bookings made at ${branchName} (cancelled ones left out), per Line and depot: containers booked, picked from the depot, still to pick, and empties available there now.`}
      />

      <SectionCard title="Filters" icon={Search} contentClassName="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <FormField label="From Date" htmlFor="brFrom" className="w-40">
            <Input id="brFrom" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField label="To Date" htmlFor="brTo" className="w-40">
            <Input id="brTo" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </FormField>
          <FormField label="Line" htmlFor="brLine" className="w-72">
            <Select id="brLine" value={carrier} onChange={(e) => setCarrier(e.target.value)}>
              <option value="">-ALL LINE-</option>
              {(data?.carriers || []).map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
              <option value="none">No Line on the booking</option>
            </Select>
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button variant="outline" disabled={!data} onClick={exportExcel}>
              <FileDown className="h-4 w-4" /> Export
            </Button>
          </div>
        </div>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      </SectionCard>

      {data && (
        <SectionCard title="Bookings by Line and depot" description={`${data.totals.bookings} booking(s) in the range`} icon={CalendarCheck} contentClassName="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  <TH className={th}>Line Code</TH>
                  <TH className={th}>Line</TH>
                  <TH className={th}>Location</TH>
                  <TH className={th}>Depot</TH>
                  <TH className={cn(th, num)}>Booking</TH>
                  <TH className={cn(th, num)}>Qty</TH>
                  <TH className={cn(th, num)}>Picked</TH>
                  <TH className={cn(th, num)}>Bal</TH>
                  <TH className={cn(th, num)}>Avail</TH>
                </tr>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.key}>
                    <TD className={cn(td, 'font-mono')}>{r.lineCode || dash}</TD>
                    <TD className={td}>{r.line || (r.qty ? none('No Line') : dash)}</TD>
                    <TD className={td}>{r.location || dash}</TD>
                    <TD className={td}>{r.depot || none('No depot')}</TD>
                    <TD className={cn(td, num)}>{r.bookings}</TD>
                    <TD className={cn(td, num)}>{r.qty}</TD>
                    <TD className={cn(td, num)}>{r.picked}</TD>
                    <TD className={cn(td, num, r.bal > 0 && 'font-semibold text-amber-700 dark:text-amber-400')}>{r.bal}</TD>
                    <TD className={cn(td, num)}>{r.depotId ? r.avail : dash}</TD>
                  </TR>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-muted-foreground">No bookings for these filters.</td>
                  </tr>
                )}
              </TBody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 bg-muted/50 font-semibold">
                    <td className={td} colSpan={4}>Total</td>
                    <td className={cn(td, num)}>{data.totals.bookings}</td>
                    <td className={cn(td, num)}>{data.totals.qty}</td>
                    <td className={cn(td, num)}>{data.totals.picked}</td>
                    <td className={cn(td, num)}>{data.totals.bal}</td>
                    <td className={td} />
                  </tr>
                </tfoot>
              )}
            </Table>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
