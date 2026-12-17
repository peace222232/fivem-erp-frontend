import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, FileText, Loader2, Printer, RotateCcw, Search } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import FormField from '@/components/master/FormField';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import PageHeader from '@/components/dashboard/PageHeader';
import ListPagination from '@/components/list/ListPagination';
import { useMasterList } from '@/hooks/useMasterList';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { BL_TYPES, BlTypeBadge, HoldBadge } from '@/lib/bl';
import { arrivesAt, containerCount, downloadImportBlPdf, importBlPath } from '@/lib/importBl';

// The search panel (like TransVision's B/L Search). Applied when Search is pressed.
const NO_FILTERS = { from: '', to: '', vessel: '', blType: '', pod: '', by: 'all', match: 'like', value: '' };
const SEARCH_BY = [
  ['all', 'Any of these'],
  ['blNo', 'BL No'],
  ['shipper', 'Shipper'],
  ['consignee', 'Consignee'],
  ['containerNo', 'Container No'],
  ['bookingNo', 'Booking No'],
];
const COLS = 17;
/** Only the filled-in search fields, for the address. */
const params = (f) => Object.fromEntries(Object.entries(f).filter(([k, v]) => v && !(k === 'by' && v === 'all') && !(k === 'match' && v === 'like')));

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
  const [filters, setFilters] = useState(NO_FILTERS); // applied
  const [draft, setDraft] = useState(NO_FILTERS); // being typed
  const [options, setOptions] = useState({ vessels: [], pods: [] });
  const [printing, setPrinting] = useState('');

  const api = useMemo(
    () => ({ list: (p) => http.get('/import/bl', { params: { ...p, ...(filters.value ? { search: undefined } : {}), ...params(filters) } }).then((r) => r.data) }),
    [filters]
  );
  const list = useMasterList(api);
  const { setPage } = list;

  useEffect(() => {
    http
      .get('/import/bl/options')
      .then((r) => setOptions(r.data))
      .catch((err) => showError(apiError(err, 'Could not load the filter lists')));
  }, [showError]);

  const setDraftField = (k) => (e) => setDraft((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const runSearch = (e) => {
    e?.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) return toast.error('From date cannot be after the To date');
    setFilters(draft);
    setPage(1);
    return undefined;
  };
  const resetFilters = () => {
    setDraft(NO_FILTERS);
    setFilters(NO_FILTERS);
    list.setSearch('');
    setPage(1);
  };
  const hasFilters = Object.keys(params(filters)).length > 0;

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

      <form onSubmit={runSearch} className="rounded-xl border border-border/60 bg-muted/40 p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Search className="h-4 w-4 text-primary" /> BL Search
        </div>
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          <FormField label="From (BL Date)" htmlFor="ibFrom">
            <Input id="ibFrom" type="date" value={draft.from} onChange={setDraftField('from')} />
          </FormField>
          <FormField label="To" htmlFor="ibTo">
            <Input id="ibTo" type="date" value={draft.to} onChange={setDraftField('to')} />
          </FormField>
          <FormField label="Vessel – Voyage" htmlFor="ibVessel" className="sm:col-span-2 lg:col-span-1">
            <SearchSelect id="ibVessel" value={draft.vessel} onChange={setDraftField('vessel')} options={options.vessels}
              placeholder="All vessels" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="BL Type" htmlFor="ibType">
            <Select id="ibType" value={draft.blType} onChange={setDraftField('blType')}>
              <option value="">All BL Types</option>
              {BL_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.value}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="POD" htmlFor="ibPod">
            <Select id="ibPod" value={draft.pod} onChange={setDraftField('pod')}>
              <option value="">All PODs</option>
              {options.pods.map((p) => (
                <option key={p.value} value={p.value}>{p.label} ({p.hint})</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Search by" htmlFor="ibBy">
            <Select id="ibBy" value={draft.by} onChange={setDraftField('by')}>
              {SEARCH_BY.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Criteria" htmlFor="ibMatch">
            <Select id="ibMatch" value={draft.match} onChange={setDraftField('match')}>
              <option value="like">Like (contains)</option>
              <option value="equal">Equal To</option>
            </Select>
          </FormField>
          <FormField label="Value" htmlFor="ibValue" className="sm:col-span-2 lg:col-span-1">
            <Input id="ibValue" value={draft.value} onChange={setDraftField('value')} placeholder="e.g. BL No, container no…" />
          </FormField>
          <div className="flex gap-2 lg:col-span-2 xl:col-span-2">
            <Button type="submit">
              <Search className="h-4 w-4" /> Search
            </Button>
            {(hasFilters || list.search || JSON.stringify(draft) !== JSON.stringify(NO_FILTERS)) && (
              <Button type="button" variant="outline" onClick={resetFilters}>
                <RotateCcw className="h-4 w-4" /> Clear
              </Button>
            )}
          </div>
        </div>
        {list.search && !filters.value && (
          <p className="mt-2 text-xs text-muted-foreground">Showing results for "{list.search}" from the top search. Press Clear to see all.</p>
        )}
      </form>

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
                <TH className="whitespace-nowrap">CAN Date</TH>
                <TH className="whitespace-nowrap">Arrival Date</TH>
                <TH className="whitespace-nowrap">IGM No</TH>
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
                    <TD className="whitespace-nowrap">{bl.canDate ? fmtDate(bl.canDate) : <span className="text-muted-foreground">—</span>}</TD>
                    <TD className="whitespace-nowrap">{bl.arrivalDate ? fmtDate(bl.arrivalDate) : <span className="text-muted-foreground">—</span>}</TD>
                    <TD className="whitespace-nowrap font-mono">{bl.igmNo || <span className="text-muted-foreground">—</span>}</TD>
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
