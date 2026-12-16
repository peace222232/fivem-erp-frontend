import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Anchor, Eye, FileText, Filter, Loader2, Printer, RotateCcw, Search, Ship, Tag } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import PageHeader from '@/components/dashboard/PageHeader';
import FilterSelect from '@/components/list/FilterSelect';
import ListPagination from '@/components/list/ListPagination';
import { useMasterList } from '@/hooks/useMasterList';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { BL_TYPES, BlTypeBadge, HoldBadge } from '@/lib/bl';
import { arrivesAt, containerCount, downloadImportBlPdf, importBlPath } from '@/lib/importBl';

const NO_FILTERS = { blType: '', vessel: '', pod: '' };
const COLS = 14;

/** A port as "NAME (CODE)", or a dash. */
const portText = (p) => (p ? `${p.name}${p.code ? ` (${p.code})` : ''}` : '—');

/** A long free-text box (shipper, consignee, notify) cut to its first line. */
function Party({ text }) {
  if (!text) return <span className="text-muted-foreground">—</span>;
  const first = text.split('\n')[0];
  return (
    <span className="block max-w-[200px] truncate" title={text}>
      {first}
    </span>
  );
}

/** Import → Bill of Lading: other branches' BLs arriving at this branch. View only. */
export default function ImportBlList() {
  const navigate = useNavigate();
  const toast = useToast();
  const showError = toast.error;
  const branch = useBranch();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [options, setOptions] = useState({ vessels: [], pods: [] });
  const [printing, setPrinting] = useState('');

  const api = useMemo(() => ({ list: (p) => http.get('/import/bl', { params: { ...p, ...filters } }).then((r) => r.data) }), [filters]);
  const list = useMasterList(api);
  const { setPage } = list;

  useEffect(() => {
    http
      .get('/import/bl/options')
      .then((r) => setOptions(r.data))
      .catch((err) => showError(apiError(err, 'Could not load the filter lists')));
  }, [showError]);

  const setFilter = (k) => (v) => {
    setFilters((f) => ({ ...f, [k]: v }));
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
      await downloadImportBlPdf(bl.fromBranch.code, bl._id);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the BL PDF'));
    } finally {
      setPrinting('');
    }
  };
  const open = (bl) => navigate(importBlPath(bl));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import"
        highlightedText="Bills of Lading"
        description={`BLs made by other branches for cargo arriving at ${arrivesAt(branch)} (${branch.name}). View only.`}
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={list.search}
          onChange={(e) => list.setSearch(e.target.value)}
          placeholder="Search BL No, shipper, consignee, container no…"
          aria-label="Search"
          className="h-10 bg-background/50 pl-9 transition-all focus:bg-background"
        />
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
            <FilterSelect icon={Ship} label="Vessel – Voyage" allLabel="All Vessels" value={filters.vessel} onChange={setFilter('vessel')}
              options={options.vessels} className="sm:w-[200px]" />
            <FilterSelect icon={Anchor} label="POD" allLabel="All PODs" value={filters.pod} onChange={setFilter('pod')}
              options={options.pods} className="sm:w-[170px]" />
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
                <TH className="whitespace-nowrap">BL Type</TH>
                <TH className="whitespace-nowrap">BL Status</TH>
                <TH className="whitespace-nowrap">From</TH>
                <TH className="min-w-[150px]">Shipper</TH>
                <TH className="min-w-[150px]">Consignee</TH>
                <TH className="min-w-[150px]">Notify</TH>
                <TH className="min-w-[140px]">POL</TH>
                <TH className="min-w-[140px]">POD</TH>
                <TH className="whitespace-nowrap">Vessel – Voyage</TH>
                <TH className="whitespace-nowrap">Sailed On</TH>
                <TH className="whitespace-nowrap">Containers</TH>
                <TH className="whitespace-nowrap">Release / Hold</TH>
              </tr>
            </THead>
            <TBody>
              {list.loading &&
                Array.from({ length: Math.min(list.limit, 8) }).map((_, i) => (
                  <TR key={`skeleton-${i}`} className="h-14 hover:bg-transparent">
                    {Array.from({ length: COLS }).map((__, j) => (
                      <TD key={j}><Skeleton className="h-4 w-16" /></TD>
                    ))}
                  </TR>
                ))}
              {!list.loading &&
                list.data.map((bl) => (
                  <TR key={`${bl.fromBranch.code}-${bl._id}`} className="h-14 cursor-pointer" onClick={() => open(bl)}>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon-sm" onClick={() => open(bl)} title="View" aria-label={`View ${bl.blNo}`}>
                          <Eye className="h-4 w-4 text-link" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => print(bl)} disabled={printing === bl._id} title="BL PDF" aria-label={`BL PDF for ${bl.blNo}`}>
                          {printing === bl._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                        </Button>
                      </div>
                    </TD>
                    <TD className="whitespace-nowrap">
                      <span className="block font-mono font-semibold text-link">{bl.blNo}</span>
                      {bl.actBlNo && <span className="block font-mono text-xs text-muted-foreground">{bl.actBlNo}</span>}
                    </TD>
                    <TD><BlTypeBadge type={bl.blType} /></TD>
                    <TD><Badge variant="muted">{bl.blStatus}</Badge></TD>
                    <TD className="whitespace-nowrap">{bl.fromBranch.name}</TD>
                    <TD><Party text={bl.shipper} /></TD>
                    <TD><Party text={bl.consignee} /></TD>
                    <TD><Party text={bl.notify} /></TD>
                    <TD>{portText(bl.pol)}</TD>
                    <TD>{portText(bl.pod)}</TD>
                    <TD className="whitespace-nowrap">{bl.vesselVoyage || '—'}</TD>
                    <TD className="whitespace-nowrap">{bl.sailDate ? fmtDate(bl.sailDate) : <span className="text-muted-foreground">Not sailed</span>}</TD>
                    <TD className="whitespace-nowrap">{containerCount(bl.containers)}</TD>
                    <TD><HoldBadge hold={bl.holdStatus} always /></TD>
                  </TR>
                ))}
              {!list.loading && !list.data.length && (
                <tr>
                  <td colSpan={COLS} className="p-0">
                    <EmptyState
                      icon={FileText}
                      title={hasFilters || list.search ? 'No BLs found' : 'No import BLs yet'}
                      action={hasFilters && <Button variant="outline" size="sm" onClick={resetFilters}><RotateCcw className="h-3.5 w-3.5" /> Reset filters</Button>}
                    >
                      {hasFilters || list.search
                        ? 'No BL matches this search or these filters.'
                        : `BLs show here when another branch makes a BL whose Port of Discharge is ${arrivesAt(branch)}.`}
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
    </div>
  );
}
