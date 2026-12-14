import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity, Anchor, Building2, CalendarCheck, FileDown, FileText, Filter, Loader2, MapPin, Plus, RotateCcw, Search, X,
} from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusPill } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError, cn } from '@/lib/utils';
import { BOOKING_STATUSES, containerSummary, fmtDate } from '@/lib/booking';
import { exportBookings } from '@/lib/bookingExcel';
import { downloadCro } from '@/lib/croPdf';
import RowActions from '@/components/master/RowActions';
import FilterSelect from '@/components/list/FilterSelect';
import DateRangeFilter from '@/components/list/DateRangeFilter';
import ColumnsMenu from '@/components/list/ColumnsMenu';
import ListPagination, { PAGE_SIZES } from '@/components/list/ListPagination';
import BookingTabs, { BOOKING_BASE } from './BookingTabs';
import EmptyState from '@/components/ui/empty-state';
import ContainerBlocks from '@/components/ContainerBlocks';

// Remembered on this computer between visits (as the reference does).
const FILTERS_KEY = 'fivem_booking_filters';
const COLUMNS_KEY = 'fivem_booking_columns';
const NO_FILTERS = { status: '', from: '', to: '', party: '', pol: '', pod: '' };

// Columns that can be hidden. Tick box, Actions and Booking No always show.
const COLUMN_LABELS = {
  doNo: 'DO No',
  bookingDate: 'Booking Date',
  party: 'Booking Party',
  route: 'POL → POD',
  vessel: 'Vessel / Voyage',
  containers: 'Containers',
  status: 'Status',
  rateAgreedBy: 'Rate Agreed By',
};
const ALL_COLUMNS = Object.fromEntries(Object.keys(COLUMN_LABELS).map((k) => [k, true]));

const readSaved = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: just don't remember */
  }
};

const TH_CLASS = 'whitespace-nowrap';

export default function BookingSearch() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [urlParams] = useSearchParams();

  // A link with ?status= (from the dashboard) opens with just that status; otherwise the last filters come back.
  const [saved] = useState(() => readSaved(FILTERS_KEY));
  const [filters, setFilters] = useState(() => {
    const urlStatus = urlParams.get('status');
    if (BOOKING_STATUSES.includes(urlStatus)) return { ...NO_FILTERS, status: urlStatus };
    return Object.fromEntries(Object.keys(NO_FILTERS).map((k) => [k, typeof saved[k] === 'string' ? saved[k] : '']));
  });
  const [columns, setColumns] = useState(() => ({ ...ALL_COLUMNS, ...readSaved(COLUMNS_KEY) }));
  const [options, setOptions] = useState({ parties: [], pols: [], pods: [] });

  const params = useMemo(() => Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), [filters]);
  const api = useMemo(() => {
    const base = resource('bookings');
    return { ...base, list: (p) => base.list({ ...p, ...params }) };
  }, [params]);
  const list = useMasterList(api, { pageSize: PAGE_SIZES.includes(saved.limit) ? saved.limit : 20 });

  useEffect(() => save(FILTERS_KEY, { ...filters, limit: list.limit }), [filters, list.limit]);
  useEffect(() => save(COLUMNS_KEY, columns), [columns]);
  useEffect(() => {
    http
      .get('/bookings/filter-options')
      .then(({ data }) => setOptions(data))
      .catch(() => {});
  }, []);

  const [exporting, setExporting] = useState(false);
  const [exportingTicked, setExportingTicked] = useState(false);
  // Ticked bookings for the PDF (CRO) button, in the order they were ticked. Kept across pages.
  const [ticked, setTicked] = useState([]);
  const [makingPdf, setMakingPdf] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const setFilter = (k) => (v) => {
    setFilters((f) => ({ ...f, [k]: v }));
    list.setPage(1);
  };
  const setDates = (from, to) => {
    setFilters((f) => ({ ...f, from, to }));
    list.setPage(1);
  };
  const hasFilters = Object.values(filters).some(Boolean) || list.search.trim() !== '';
  const resetFilters = () => {
    setFilters(NO_FILTERS);
    list.setSearch('');
    list.setPage(1);
  };

  const counts = list.statusCounts || {};
  const statusOptions = BOOKING_STATUSES.map((s) => ({ value: s, label: s, count: counts[s] ?? 0 }));
  const partyOptions = options.parties.map((p) => ({ value: p._id, label: p.partyName, hint: p.partyCode }));
  const portOptions = (ports) => ports.map((p) => ({ value: p._id, label: p.name, hint: p.code }));

  const toExcel = async () => {
    setExporting(true);
    try {
      const { data } = await http.get('/bookings', { params: { ...params, search: list.search.trim() || undefined, all: 1 } });
      if (!data.data.length) {
        toast.error('No bookings match these filters');
        return;
      }
      await exportBookings(data.data);
      toast.success(`${data.data.length} booking(s) exported`);
    } catch (err) {
      toast.error(apiError(err, 'Could not export'));
    } finally {
      setExporting(false);
    }
  };

  // Excel of the ticked bookings only (the Excel button at the top exports everything that matches the filters).
  const tickedToExcel = async () => {
    setExportingTicked(true);
    try {
      const { data } = await http.get('/bookings', { params: { ids: ticked.join(','), all: 1 } });
      if (!data.data.length) {
        toast.error('Those bookings no longer exist');
        return;
      }
      await exportBookings(data.data);
      toast.success(`${data.data.length} booking(s) exported`);
    } catch (err) {
      toast.error(apiError(err, 'Could not export'));
    } finally {
      setExportingTicked(false);
    }
  };

  const toggle = (id) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const pageIds = list.data.map((b) => b._id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => ticked.includes(id));
  const togglePage = () =>
    setTicked((t) => (allOnPage ? t.filter((id) => !pageIds.includes(id)) : [...t, ...pageIds.filter((id) => !t.includes(id))]));

  const toPdf = async () => {
    setMakingPdf(true);
    try {
      const count = await downloadCro(ticked);
      toast.success(`CRO downloaded (${count} page set${count === 1 ? '' : 's'})`);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the CRO PDF'));
    } finally {
      setMakingPdf(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await http.delete(`/bookings/${toDelete._id}`);
      toast.success(data.message);
      setTicked((t) => t.filter((id) => id !== toDelete._id));
      setToDelete(null);
      list.reload();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const col = columns;
  const colCount = 3 + Object.values(col).filter(Boolean).length;
  const showSkeleton = list.loading;

  return (
    <div className={cn('space-y-6', ticked.length > 0 && 'pb-24')}>
      <BookingTabs active="search" onGo={navigate} />

      {/* Search + main buttons */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={list.search}
            onChange={(e) => list.setSearch(e.target.value)}
            placeholder="Search Booking No, DO No, party, vessel, voyage…"
            aria-label="Search"
            className="h-10 bg-background/50 pl-9 transition-all focus:bg-background"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={toExcel}
            disabled={exporting || list.total === 0}
            title="Export every booking that matches the filters"
            className="h-10"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Excel
          </Button>
          <Button onClick={() => navigate(`${BOOKING_BASE}/new`)} className="h-10 px-4 font-semibold shadow-sm transition-all hover:shadow-md">
            <Plus className="h-4 w-4" />
            <span className="hidden lg:inline">Add New Booking</span>
            <span className="lg:hidden">Add Booking</span>
          </Button>
        </div>
      </div>

      {/* Filter strip (from the reference) */}
      <div className="rounded-xl border border-border/60 bg-muted/40 p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden shrink-0 items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:flex">
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </div>
          <div className="mx-1 hidden h-6 w-px shrink-0 bg-border/60 sm:block" />

          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <FilterSelect icon={Activity} label="Status" allLabel="All Statuses" value={filters.status} onChange={setFilter('status')} options={statusOptions} />
            <FilterSelect icon={Building2} label="Booking Party" allLabel="All Parties" value={filters.party} onChange={setFilter('party')} options={partyOptions} className="sm:w-[170px]" />
            <FilterSelect icon={Anchor} label="POL" allLabel="All Loading Ports" value={filters.pol} onChange={setFilter('pol')} options={portOptions(options.pols)} />
            <FilterSelect icon={MapPin} label="POD" allLabel="All Destinations" value={filters.pod} onChange={setFilter('pod')} options={portOptions(options.pods)} />
            <DateRangeFilter from={filters.from} to={filters.to} onApply={setDates} />
            <ColumnsMenu labels={COLUMN_LABELS} visible={columns} onChange={setColumns} />
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 shrink-0 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:text-foreground">
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
        {list.error && <div className="border-b border-error/30 bg-error/10 px-4 py-2 text-sm text-error">{list.error}</div>}
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr className="h-12">
                <TH className="w-[50px]">
                  <input
                    type="checkbox"
                    aria-label="Tick all bookings on this page"
                    checked={allOnPage}
                    onChange={togglePage}
                    disabled={pageIds.length === 0}
                    className="h-4 w-4 cursor-pointer accent-[hsl(var(--primary))]"
                  />
                </TH>
                <TH className={cn(TH_CLASS, 'w-24')}>Actions</TH>
                <TH className={TH_CLASS}>Booking No</TH>
                {col.doNo && <TH className={TH_CLASS}>DO No</TH>}
                {col.bookingDate && <TH className={TH_CLASS}>Booking Date</TH>}
                {col.party && <TH className={cn(TH_CLASS, 'min-w-[150px]')}>Booking Party</TH>}
                {col.route && <TH className={cn(TH_CLASS, 'min-w-[160px]')}>POL → POD</TH>}
                {col.vessel && <TH className={TH_CLASS}>Vessel / Voyage</TH>}
                {col.containers && <TH className={TH_CLASS}>Containers</TH>}
                {col.status && <TH className={TH_CLASS}>Status</TH>}
                {col.rateAgreedBy && <TH className={TH_CLASS}>Rate Agreed By</TH>}
              </tr>
            </THead>
            <TBody>
              {showSkeleton &&
                Array.from({ length: Math.min(list.limit, 10) }).map((_, i) => (
                  <TR key={`skeleton-${i}`} className="h-16 hover:bg-transparent">
                    <TD><Skeleton className="h-4 w-4" /></TD>
                    <TD><Skeleton className="h-6 w-14" /></TD>
                    <TD><Skeleton className="h-4 w-16" /></TD>
                    {col.doNo && <TD><Skeleton className="h-4 w-14" /></TD>}
                    {col.bookingDate && <TD><Skeleton className="h-4 w-20" /></TD>}
                    {col.party && <TD><Skeleton className="h-4 w-32" /></TD>}
                    {col.route && <TD><Skeleton className="h-4 w-36" /></TD>}
                    {col.vessel && <TD><Skeleton className="h-4 w-24" /></TD>}
                    {col.containers && <TD><Skeleton className="h-4 w-28" /></TD>}
                    {col.status && <TD><Skeleton className="h-7 w-20 rounded-lg" /></TD>}
                    {col.rateAgreedBy && <TD><Skeleton className="h-4 w-24" /></TD>}
                  </TR>
                ))}

              {!showSkeleton &&
                list.data.map((b) => {
                  const first = b.lines[0];
                  return (
                    <TR
                      key={b._id}
                      className={cn('h-16 cursor-pointer transition-all active:scale-[0.998]', ticked.includes(b._id) && 'bg-primary/10 hover:bg-primary/15')}
                      onClick={() => navigate(`${BOOKING_BASE}/${b._id}/view`)}
                    >
                      <TD onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Tick booking ${b.bookingNo}`}
                          checked={ticked.includes(b._id)}
                          onChange={() => toggle(b._id)}
                          className="h-4 w-4 cursor-pointer accent-[hsl(var(--primary))]"
                        />
                      </TD>
                      <TD onClick={(e) => e.stopPropagation()}>
                        <RowActions
                          onEdit={() => navigate(`${BOOKING_BASE}/${b._id}`)}
                          onDelete={isAdmin ? () => setToDelete(b) : undefined}
                        />
                      </TD>
                      <TD className="font-mono text-[14px] font-bold text-foreground">{b.bookingNo}</TD>
                      {col.doNo && <TD className="font-mono text-[13px] text-foreground/80">{b.doNo || '—'}</TD>}
                      {col.bookingDate && (
                        <TD className="whitespace-nowrap text-[13px] font-medium tabular-nums text-muted-foreground">{fmtDate(b.bookingDate)}</TD>
                      )}
                      {col.party && <TD className="text-[13px] font-semibold text-foreground">{b.bookingParty?.partyName || '—'}</TD>}
                      {col.route && (
                        <TD className="min-w-[10rem] whitespace-normal text-[13px] text-foreground/80">
                          {b.portOfLoading?.place?.name || '—'} → {b.portOfDestination?.place?.name || '—'}
                        </TD>
                      )}
                      {col.vessel && (
                        <TD className="text-[13px]">
                          {first ? (
                            <>
                              <div className="font-medium text-foreground">{first.vessel?.vesselName || '—'}</div>
                              <div className="text-xs text-muted-foreground">
                                {first.voyage}{b.lines.length > 1 ? ` · +${b.lines.length - 1} line(s)` : ''}
                              </div>
                            </>
                          ) : '—'}
                        </TD>
                      )}
                      {col.containers && (
                        <TD className="min-w-[9rem]">
                          {b.status === 'Cancelled' || !b.lines.length ? (
                            <span className="text-xs text-muted-foreground">{containerSummary(b.lines) || '—'}</span>
                          ) : (
                            <div className="space-y-1">
                              {b.lines.map((l) => (
                                <ContainerBlocks
                                  key={l._id}
                                  label={`${l.size}${l.containerType}`}
                                  quantity={l.quantity}
                                  out={b.depotOut?.[l._id] || 0}
                                />
                              ))}
                            </div>
                          )}
                        </TD>
                      )}
                      {col.status && <TD><StatusPill status={b.status} /></TD>}
                      {col.rateAgreedBy && <TD className="text-[13px] text-foreground/80">{b.rateAgreedBy?.name || '—'}</TD>}
                    </TR>
                  );
                })}

              {!showSkeleton && list.data.length === 0 && (
                <tr>
                  <td colSpan={colCount} className="p-0">
                    <EmptyState
                      icon={CalendarCheck}
                      title={hasFilters ? 'No bookings found' : 'No bookings yet'}
                      action={hasFilters && <Button variant="outline" size="sm" onClick={resetFilters}><RotateCcw className="h-3.5 w-3.5" /> Reset filters</Button>}
                    >
                      {hasFilters ? 'No bookings match these filters.' : 'Click Add New Booking to create one.'}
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
          noun={list.total === 1 ? 'booking' : 'bookings'}
        />
      </div>

      {ticked.length > 0 && (
        <div
          role="region"
          aria-label="Ticked bookings"
          className="fixed bottom-6 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center gap-2 rounded-2xl bg-deep px-3 py-3 text-white shadow-xl shadow-deep/25 dark:ring-1 dark:ring-white/10 sm:px-4"
        >
          <span className="mr-auto whitespace-nowrap text-sm">
            <span className="mr-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-surface px-1.5 text-xs font-semibold text-brand-900">
              {ticked.length}
            </span>
            <span className="hidden sm:inline">booking{ticked.length === 1 ? '' : 's'} </span>ticked
          </span>
          <Button size="sm" onClick={toPdf} disabled={makingPdf} className="bg-surface text-brand-900 hover:bg-brand-50">
            {makingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} CRO PDF
          </Button>
          <Button size="sm" onClick={tickedToExcel} disabled={exportingTicked} className="bg-white/10 text-white hover:bg-white/20">
            {exportingTicked ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Excel
          </Button>
          <button
            type="button"
            onClick={() => setTicked([])}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Clear ticks"
            title="Clear ticks"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete this booking?"
        message={toDelete ? `Booking ${toDelete.bookingNo} and its container lines will be permanently deleted. This cannot be undone.` : ''}
      />
    </div>
  );
}
