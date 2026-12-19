import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Filter, Loader2, Pencil, Plus, Printer, RefreshCw, RotateCcw, Search, Shuffle, Tag } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog } from '@/components/ui/dialog';
import EmptyState from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import FilterSelect from '@/components/list/FilterSelect';
import DateRangeFilter from '@/components/list/DateRangeFilter';
import ListPagination from '@/components/list/ListPagination';
import { useMasterList } from '@/hooks/useMasterList';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { BL_STATUSES, BL_TYPES, BlTypeBadge, HoldBadge, SWITCH_BASE } from '@/lib/bl';
import { downloadSwitchBlPdf } from '@/lib/blPdf';
import BlTabs from './BlTabs';

const NO_FILTERS = { blType: '', blStatus: '', from: '', to: '' };
const TABS = ['Search Switch BL', 'Switch BL'];

function sizes(containers = []) {
  const n = {};
  for (const c of containers) n[`${c.size}${c.containerType}`] = (n[`${c.size}${c.containerType}`] || 0) + 1;
  return Object.entries(n).map(([k, v]) => `${v} × ${k}`).join(', ');
}

/** Create Switch BL: the 1st BLs (RFS / SOB, of any branch) that tranship at our port and have no switch BL yet. */
function CreateDialog({ open, onClose, onMade }) {
  const toast = useToast();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [making, setMaking] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    setRows(null);
    setError('');
    http
      .get('/switch-bl/candidates')
      .then((r) => setRows(r.data.data))
      .catch((err) => setError(apiError(err, 'Could not load the 1st BLs')));
  }, []);

  // Load each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setQ('');
    load();
  }, [open, load]);

  const make = async (row) => {
    setMaking(row._id);
    try {
      const { data } = await http.post('/switch-bl', { firstBl: row._id });
      toast.success(data.message);
      onMade(data.bl._id);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the switch BL'));
      load();
    } finally {
      setMaking('');
    }
  };

  const shown = (rows || []).filter((r) => {
    const s = q.trim().toLowerCase();
    return !s || [r.blNo, r.bookingNo, r.shipper, r.consignee, ...r.containerNos].some((v) => String(v || '').toLowerCase().includes(s));
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="max-w-5xl"
      title="Create Switch BL"
      description="Pick the 1st BL. Everything on it is copied into a new DRAFT switch BL, which you then change. Only 1st BLs that are RFS or SOB, tranship at our port and have no switch BL yet are listed."
      footer={<Button variant="outline" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search BL No, Booking No, shipper, container…" aria-label="Search 1st BLs" className="pl-9" />
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={!rows && !error}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
        {error && <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <THead>
              <tr>
                <TH className="w-28" />
                <TH>1st BL No</TH>
                <TH>Booking No</TH>
                <TH>Shipper</TH>
                <TH>Containers</TH>
                <TH>T/S Port</TH>
                <TH>POL → FPOD</TH>
              </tr>
            </THead>
            <TBody>
              {!rows && !error && Array.from({ length: 3 }).map((_, i) => (
                <TR key={i}><TD colSpan={7}><Skeleton className="h-5 w-full" /></TD></TR>
              ))}
              {shown.map((r) => (
                <TR key={r._id}>
                  <TD>
                    <Button size="sm" onClick={() => make(r)} disabled={Boolean(making)}>
                      {making === r._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create
                    </Button>
                  </TD>
                  <TD className="whitespace-nowrap">
                    <span className="font-mono font-semibold">{r.blNo}</span> <BlTypeBadge type={r.blType} className="ml-1" />
                  </TD>
                  <TD className="whitespace-nowrap font-mono">{r.bookingNo} <span className="font-sans text-xs text-muted-foreground">({r.fromName})</span></TD>
                  <TD className="max-w-[200px] truncate" title={r.shipper}>{r.shipper || '—'}</TD>
                  <TD className="max-w-[220px] truncate font-mono text-xs" title={r.containerNos.join(', ')}>
                    {r.containerNos.length} · {r.containerNos.join(', ')}
                  </TD>
                  <TD className="whitespace-nowrap">{r.tsPort?.name}</TD>
                  <TD>{[r.pol, r.fpod].filter(Boolean).join(' → ')}</TD>
                </TR>
              ))}
              {rows && !shown.length && (
                <tr>
                  <td colSpan={7} className="p-0">
                    <EmptyState icon={Shuffle}>
                      {rows.length ? 'No 1st BL matches this search.' : 'No 1st BL is waiting for a switch BL. A 1st BL shows here once it is RFS or SOB and its booking tranships at our port.'}
                    </EmptyState>
                  </td>
                </tr>
              )}
            </TBody>
          </Table>
        </div>
      </div>
    </Dialog>
  );
}

export default function SwitchBlSearch() {
  const navigate = useNavigate();
  const toast = useToast();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [printing, setPrinting] = useState('');
  const [creating, setCreating] = useState(false);

  const api = useMemo(() => ({ list: (p) => http.get('/switch-bl', { params: { ...p, ...filters } }).then((r) => r.data) }), [filters]);
  const list = useMasterList(api);
  const { setPage } = list;

  const setFilter = (k) => (v) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };
  const setDates = (from, to) => {
    setFilters((f) => ({ ...f, from, to }));
    setPage(1);
  };
  const resetFilters = () => {
    setFilters(NO_FILTERS);
    setPage(1);
  };
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  const print = async (row) => {
    setPrinting(row._id);
    try {
      await downloadSwitchBlPdf(row._id);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the switch BL PDF'));
    } finally {
      setPrinting('');
    }
  };
  const open = (row) => navigate(`${SWITCH_BASE}/${row._id}`);

  return (
    <div className="space-y-6">
      <BlTabs active="search" onGo={navigate} base={SWITCH_BASE} labels={TABS} />

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder="Search Switch BL No, 1st BL No, Booking No, shipper…"
            aria-label="Search"
            className="h-10 bg-background/50 pl-9 transition-all focus:bg-background"
          />
        </div>
        <Button onClick={() => setCreating(true)} className="h-10 px-4 font-semibold shadow-sm transition-all hover:shadow-md">
          <Shuffle className="h-4 w-4" /> Create Switch BL
        </Button>
      </div>

      <div className="rounded-xl border border-border/60 bg-muted/40 p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:flex">
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </div>
          <div className="mx-1 hidden h-6 w-px shrink-0 bg-border/60 sm:block" />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <FilterSelect icon={Tag} label="BL Type" allLabel="All BL Types" value={filters.blType} onChange={setFilter('blType')}
              options={BL_TYPES.map((t) => ({ value: t.value, label: t.value }))} />
            <FilterSelect icon={Activity} label="BL Status" allLabel="All Statuses" value={filters.blStatus} onChange={setFilter('blStatus')}
              options={BL_STATUSES.map((s) => ({ value: s, label: s }))} />
            <DateRangeFilter from={filters.from} to={filters.to} onApply={setDates} />
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 shrink-0 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:text-foreground">
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
        {list.error && <div className="border-b border-error/30 bg-error/10 px-4 py-2 text-sm text-error">{list.error}</div>}
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr className="h-12">
                <TH className="w-24 whitespace-nowrap">Actions</TH>
                <TH className="whitespace-nowrap">Switch BL No</TH>
                <TH className="whitespace-nowrap">1st BL No</TH>
                <TH className="whitespace-nowrap">Booking No</TH>
                <TH className="whitespace-nowrap">Made On</TH>
                <TH className="min-w-[150px]">Shipper</TH>
                <TH className="whitespace-nowrap">Vessel / Voyage</TH>
                <TH className="min-w-[150px]">POL → POD</TH>
                <TH className="whitespace-nowrap">Containers</TH>
                <TH className="whitespace-nowrap">Type / Status</TH>
              </tr>
            </THead>
            <TBody>
              {list.loading &&
                Array.from({ length: Math.min(list.limit, 6) }).map((_, i) => (
                  <TR key={`skeleton-${i}`} className="h-14 hover:bg-transparent">
                    {[14, 30, 28, 16, 16, 28, 24, 28, 20, 20].map((w, j) => (
                      <TD key={j}><Skeleton className="h-4" style={{ width: `${w * 4}px` }} /></TD>
                    ))}
                  </TR>
                ))}
              {!list.loading &&
                list.data.map((row) => (
                  <TR key={row._id} className="h-14 cursor-pointer" onClick={() => open(row)}>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => open(row)} title="Open" aria-label={`Open ${row.switchBlNo}`}>
                          <Pencil className="h-4 w-4 text-link" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => print(row)} disabled={printing === row._id} title="BL PDF" aria-label={`BL PDF for ${row.switchBlNo}`}>
                          {printing === row._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                        </Button>
                      </div>
                    </TD>
                    <TD className="whitespace-nowrap font-mono font-semibold text-link">{row.switchBlNo}</TD>
                    <TD className="whitespace-nowrap font-mono">{row.firstBlNo}</TD>
                    <TD className="whitespace-nowrap font-mono">{row.bookingNo} <span className="font-sans text-xs text-muted-foreground">({row.fromName})</span></TD>
                    <TD className="whitespace-nowrap">{fmtDate(row.createdAt)}</TD>
                    <TD className="max-w-[220px] truncate" title={row.shipper}>{row.shipper || <span className="text-muted-foreground">Not typed yet</span>}</TD>
                    <TD className="whitespace-nowrap">{row.vesselVoyage || <span className="text-muted-foreground">Not sailed onwards yet</span>}</TD>
                    <TD>{[row.portOfLoading, row.placeOfDischarge].filter(Boolean).join(' → ') || '—'}</TD>
                    <TD className="whitespace-nowrap">{sizes(row.containers) || '—'}</TD>
                    <TD>
                      <span className="flex flex-wrap items-center gap-1">
                        <BlTypeBadge type={row.blType} />
                        <Badge variant="muted">{row.blStatus}</Badge>
                        <HoldBadge hold={row.holdStatus} />
                      </span>
                    </TD>
                  </TR>
                ))}
              {!list.loading && !list.data.length && (
                <tr>
                  <td colSpan={10} className="p-0">
                    <EmptyState
                      icon={Shuffle}
                      title={hasFilters || list.search ? 'No switch BLs found' : 'No switch BLs yet'}
                      action={hasFilters && <Button variant="outline" size="sm" onClick={resetFilters}><RotateCcw className="h-3.5 w-3.5" /> Reset filters</Button>}
                    >
                      {hasFilters || list.search ? 'No switch BL matches this search or these filters.' : 'Click Create Switch BL to make one from a 1st BL that tranships at our port.'}
                    </EmptyState>
                  </td>
                </tr>
              )}
            </TBody>
          </Table>
        </div>
        <ListPagination
          page={list.page}
          pages={list.pages}
          total={list.total}
          pageSize={list.limit}
          onPage={list.setPage}
          onPageSize={list.setLimit}
          loading={list.loading}
          noun={list.total === 1 ? 'switch BL' : 'switch BLs'}
        />
      </div>
      <p className={cn('text-xs text-muted-foreground', !list.total && 'hidden')}>Dates are when each switch BL was made.</p>

      <CreateDialog open={creating} onClose={() => setCreating(false)} onMade={(id) => navigate(`${SWITCH_BASE}/${id}`)} />
    </div>
  );
}
