import { useCallback, useEffect, useState } from 'react';
import { Boxes, FileDown, RefreshCw, Search } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { inventoryExcel } from '@/lib/reports';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';
import ListPagination from '@/components/list/ListPagination';

const th = 'px-3 whitespace-nowrap';
const td = 'px-3 py-1.5 text-[13px] whitespace-nowrap';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300 dark:text-slate-600">—</span>;

/** Reports → Inventory Report: the empty containers available in this branch's depots now. */
export default function InventoryReport() {
  const toast = useToast();
  const { name: branchName } = useBranch();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState('');
  const [depot, setDepot] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { from: from || undefined, to: to || undefined, location: location || undefined, type: type || undefined, depot: depot || undefined, search: query || undefined };
      setData(await http.get('/reports/inventory', { params }).then((r) => r.data));
      setPage(1);
    } catch (err) {
      setData(null);
      setError(apiError(err, 'Could not load the inventory'));
    } finally {
      setLoading(false);
    }
  }, [from, to, location, type, depot, query]);

  useEffect(() => {
    load();
  }, [load]);

  const opts = data?.options;
  const depots = (opts?.depots || []).filter((d) => !location || d.location === location);
  const label = [
    location ? opts?.locations.find((l) => l.value === location)?.label : 'All Locations',
    type || 'All Types',
    depot ? opts?.depots.find((d) => d.value === depot)?.label : 'All Depots',
    query ? `search "${query}"` : '',
  ].filter(Boolean).join(' · ');
  const exportExcel = async () => {
    try {
      await inventoryExcel(data, { from, to, label });
    } catch (err) {
      toast.error(apiError(err, 'Could not make the Excel file'));
    }
  };
  const rows = data?.rows || [];
  const shown = rows.slice((page - 1) * limit, page * limit);
  const t = data?.totals;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        highlightedText="Report"
        description={`Empty containers available now in ${branchName}'s depots, with the day each came in and how long it has been there.`}
      />

      <SectionCard title="Filters" icon={Search} contentClassName="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <FormField label="IN Date from" htmlFor="ivFrom" className="w-40">
            <Input id="ivFrom" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField label="IN Date to" htmlFor="ivTo" className="w-40">
            <Input id="ivTo" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </FormField>
          <FormField label="Location" htmlFor="ivLoc" className="w-48">
            <Select id="ivLoc" value={location} onChange={(e) => { setLocation(e.target.value); setDepot(''); }}>
              <option value="">All Locations</option>
              {(opts?.locations || []).map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Type" htmlFor="ivType" className="w-32">
            <Select id="ivType" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All Types</option>
              {(opts?.types || []).map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Depot" htmlFor="ivDepot" className="w-56">
            <Select id="ivDepot" value={depot} onChange={(e) => setDepot(e.target.value)}>
              <option value="">All Depots</option>
              {depots.map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Search" htmlFor="ivSearch" className="w-48">
            <Input id="ivSearch" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Container No…" />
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
        <SectionCard
          title="Containers in depot"
          description={`${t.containers} container(s) · Line is always FIVEM SHIPPING (our own containers)`}
          icon={Boxes}
          contentClassName="p-0 sm:p-0"
        >
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  <TH className={th}>Line</TH>
                  <TH className={th}>Container</TH>
                  <TH className={th}>Size</TH>
                  <TH className={th}>Type</TH>
                  <TH className={th}>ISO</TH>
                  <TH className={th}>Depot Name</TH>
                  <TH className={th}>Location</TH>
                  <TH className={th}>IN Date</TH>
                  <TH className={cn(th, num)}>Days in Depot</TH>
                </tr>
              </THead>
              <TBody>
                {shown.map((r) => (
                  <TR key={r._id}>
                    <TD className={td}>{r.line}</TD>
                    <TD className={cn(td, 'font-mono')}>{r.containerNo}</TD>
                    <TD className={td}>{r.size}</TD>
                    <TD className={td}>{r.containerType}</TD>
                    <TD className={cn(td, 'font-mono')}>{r.iso || dash}</TD>
                    <TD className={td}>{r.depot || dash}</TD>
                    <TD className={td}>{r.location || dash}</TD>
                    <TD className={td}>{r.inDate ? fmtDate(r.inDate) : dash}</TD>
                    <TD className={cn(td, num)}>{r.days ?? dash}</TD>
                  </TR>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-muted-foreground">No containers for these filters.</td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
          {rows.length > 0 && (
            <ListPagination page={page} pages={Math.max(1, Math.ceil(rows.length / limit))} total={rows.length} pageSize={limit} onPage={setPage} onPageSize={(n) => { setLimit(n); setPage(1); }} noun="containers" />
          )}
          <div className="flex flex-wrap justify-end gap-x-6 gap-y-2 border-t bg-muted/40 px-4 py-3 text-sm">
            <span>Total Teus <b className="tabular-nums">{t.teus}</b></span>
            <span>Total 20' <b className="tabular-nums">{t.n20}</b></span>
            <span>Total 40' <b className="tabular-nums">{t.n40}</b></span>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
