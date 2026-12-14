import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, FileText, Filter, Hand, Loader2, Pencil, Printer, RotateCcw, Search, Ship, Split, Tag } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import FilterSelect from '@/components/list/FilterSelect';
import DateRangeFilter from '@/components/list/DateRangeFilter';
import ListPagination from '@/components/list/ListPagination';
import { useMasterList } from '@/hooks/useMasterList';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { BL_BASE, BL_STATUSES, BL_TYPES, BlTypeBadge, HOLD_STATUSES, HoldBadge, SPLIT_BASE } from '@/lib/bl';
import { downloadBlPdf } from '@/lib/blPdf';
import BlTabs from './BlTabs';

const NO_FILTERS = { vessel: '', blType: '', blStatus: '', hold: '', from: '', to: '' };
const route = (b) => [b?.portOfLoading?.place?.name, b?.portOfDestination?.place?.name].filter(Boolean).join(' → ');

/** Size × count, e.g. "2 × 20GP, 1 × 40HC". */
function sizes(containers = []) {
  const n = {};
  for (const c of containers) n[`${c.size}${c.containerType}`] = (n[`${c.size}${c.containerType}`] || 0) + 1;
  return Object.entries(n).map(([k, v]) => `${v} × ${k}`).join(', ');
}

export default function BlSearch() {
  const navigate = useNavigate();
  const toast = useToast();
  const showError = toast.error;
  const [filters, setFilters] = useState(NO_FILTERS);
  const [vessels, setVessels] = useState([]);
  const [printing, setPrinting] = useState('');

  const api = useMemo(() => ({ list: (p) => http.get('/bl', { params: { ...p, ...filters } }).then((r) => r.data) }), [filters]);
  const list = useMasterList(api);
  const { setPage } = list;

  useEffect(() => {
    http
      .get('/bl/filter-options')
      .then((r) => setVessels(r.data.vessels))
      .catch((err) => showError(apiError(err, 'Could not load the vessels')));
  }, [showError]);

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

  const print = async (bl) => {
    setPrinting(bl._id);
    try {
      await downloadBlPdf(bl._id);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the BL PDF'));
    } finally {
      setPrinting('');
    }
  };

  const open = (bl) => navigate(`${BL_BASE}/${bl._id}`);

  return (
    <div className="space-y-6">
      <BlTabs active="search" onGo={navigate} />

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder="Search BL No, Act BL No, Booking No, shipper, consignee…"
            aria-label="Search"
            className="h-10 bg-background/50 pl-9 transition-all focus:bg-background"
          />
        </div>
        <Button onClick={() => navigate(SPLIT_BASE)} className="h-10 px-4 font-semibold shadow-sm transition-all hover:shadow-md">
          <Split className="h-4 w-4" /> Create BL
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
            <FilterSelect icon={Ship} label="Vessel" allLabel="All Vessels" value={filters.vessel} onChange={setFilter('vessel')}
              options={vessels.map((v) => ({ value: v._id, label: v.vesselName, hint: v.vesselCode }))} className="sm:w-[170px]" />
            <FilterSelect icon={Tag} label="BL Type" allLabel="All BL Types" value={filters.blType} onChange={setFilter('blType')}
              options={BL_TYPES.map((t) => ({ value: t.value, label: t.value }))} />
            <FilterSelect icon={Activity} label="BL Status" allLabel="All Statuses" value={filters.blStatus} onChange={setFilter('blStatus')}
              options={BL_STATUSES.map((s) => ({ value: s, label: s }))} />
            <FilterSelect icon={Hand} label="Release / Hold" allLabel="Release & Hold" value={filters.hold} onChange={setFilter('hold')}
              options={HOLD_STATUSES.map((s) => ({ value: s, label: s }))} />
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
                <TH className="whitespace-nowrap">BL No</TH>
                <TH className="whitespace-nowrap">Act BL No</TH>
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
                Array.from({ length: Math.min(list.limit, 8) }).map((_, i) => (
                  <TR key={`skeleton-${i}`} className="h-14 hover:bg-transparent">
                    {[14, 28, 16, 14, 16, 28, 24, 28, 20, 20].map((w, j) => (
                      <TD key={j}><Skeleton className="h-4" style={{ width: `${w * 4}px` }} /></TD>
                    ))}
                  </TR>
                ))}
              {!list.loading &&
                list.data.map((bl) => (
                  <TR key={bl._id} className="h-14 cursor-pointer" onClick={() => open(bl)}>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => open(bl)} title="Open" aria-label={`Open ${bl.blNo}`}>
                          <Pencil className="h-4 w-4 text-link" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => print(bl)} disabled={printing === bl._id} title="BL PDF" aria-label={`BL PDF for ${bl.blNo}`}>
                          {printing === bl._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                        </Button>
                      </div>
                    </TD>
                    <TD className="whitespace-nowrap font-mono font-semibold text-link">{bl.blNo}</TD>
                    <TD className="whitespace-nowrap font-mono">{bl.actBlNo || <span className="text-muted-foreground">—</span>}</TD>
                    <TD className="font-mono">{bl.booking?.bookingNo}</TD>
                    <TD className="whitespace-nowrap">{fmtDate(bl.createdAt)}</TD>
                    <TD className="max-w-[220px] truncate" title={bl.shipper}>{bl.shipper || <span className="text-muted-foreground">Not typed yet</span>}</TD>
                    <TD className="whitespace-nowrap">{bl.vesselVoyage || '—'}</TD>
                    <TD>{route(bl.booking) || '—'}</TD>
                    <TD className="whitespace-nowrap">{sizes(bl.containers) || '—'}</TD>
                    <TD>
                      <span className="flex flex-wrap items-center gap-1">
                        <BlTypeBadge type={bl.blType} />
                        <Badge variant="muted">{bl.blStatus}</Badge>
                        <HoldBadge hold={bl.holdStatus} />
                      </span>
                    </TD>
                  </TR>
                ))}
              {!list.loading && !list.data.length && (
                <tr>
                  <td colSpan={10} className="p-0">
                    <EmptyState
                      icon={FileText}
                      title={hasFilters || list.search ? 'No BLs found' : 'No Bills of Lading yet'}
                      action={hasFilters && <Button variant="outline" size="sm" onClick={resetFilters}><RotateCcw className="h-3.5 w-3.5" /> Reset filters</Button>}
                    >
                      {hasFilters || list.search ? 'No BL matches this search or these filters.' : 'Click Create BL to make one from a booking’s Depot Out containers.'}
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
          noun={list.total === 1 ? 'BL' : 'BLs'}
        />
      </div>
      <p className={cn('text-xs text-muted-foreground', !list.total && 'hidden')}>Dates are when each BL was made on Split or Merge BL.</p>
    </div>
  );
}
