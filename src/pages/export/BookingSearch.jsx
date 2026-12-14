import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileDown, FileText, Loader2, CalendarCheck, X } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusPill } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError, cn } from '@/lib/utils';
import { BOOKING_STATUSES, containerSummary, fmtDate } from '@/lib/booking';
import { exportBookings } from '@/lib/bookingExcel';
import { downloadCro } from '@/lib/croPdf';
import MasterShell from '@/components/master/MasterShell';
import RowActions from '@/components/master/RowActions';
import BookingTabs, { BOOKING_BASE } from './BookingTabs';
import EmptyState from '@/components/ui/empty-state';
import ContainerBlocks from '@/components/ContainerBlocks';

const CHIP_TONE = {
  '': 'bg-primary text-primary-foreground border-primary',
  Pending: 'bg-amber-50 text-amber-800 border-amber-300',
  Done: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  Cancelled: 'bg-red-50 text-red-700 border-red-300',
};

export default function BookingSearch() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [urlParams] = useSearchParams();
  const startStatus = BOOKING_STATUSES.includes(urlParams.get('status')) ? urlParams.get('status') : '';
  const [filters, setFilters] = useState({ from: '', to: '', status: startStatus });

  const params = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
    [filters]
  );
  const api = useMemo(() => {
    const base = resource('bookings');
    return { ...base, list: (p) => base.list({ ...p, ...params }) };
  }, [params]);
  const list = useMasterList(api);

  const [exporting, setExporting] = useState(false);
  const [exportingTicked, setExportingTicked] = useState(false);
  // Ticked bookings for the PDF (CRO) button, in the order they were ticked. Kept across pages.
  const [ticked, setTicked] = useState([]);
  const [makingPdf, setMakingPdf] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const setFilter = (k) => (e) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    list.setPage(1);
  };
  const setStatus = (status) => {
    setFilters((f) => ({ ...f, status }));
    list.setPage(1);
  };
  const counts = list.statusCounts || {};
  const datesWrong = filters.from && filters.to && filters.to < filters.from;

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

  // Excel of the ticked bookings only (the toolbar Excel button exports everything that matches the filters).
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

  return (
    <div className={cn(ticked.length > 0 && 'pb-24')}>
      <BookingTabs active="search" onGo={navigate} />

      <div className="mb-3 flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-700">From Date</span>
          <Input type="date" value={filters.from} onChange={setFilter('from')} className="w-40" />
        </label>
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-700">To Date</span>
          <Input type="date" value={filters.to} onChange={setFilter('to')} className="w-40" min={filters.from || undefined} />
        </label>
        {(filters.from || filters.to) && (
          <Button variant="ghost" size="sm" onClick={() => { setFilters((f) => ({ ...f, from: '', to: '' })); list.setPage(1); }}>
            Clear dates
          </Button>
        )}
        {datesWrong && <p className="pb-2 text-xs text-red-600">To Date is before From Date.</p>}
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {['', ...BOOKING_STATUSES].map((st) => {
          const active = filters.status === st;
          const n = counts[st || 'All'];
          return (
            <button
              key={st || 'all'}
              type="button"
              onClick={() => setStatus(st)}
              aria-pressed={active}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                active ? CHIP_TONE[st] : 'border-sand-300 bg-surface text-slate-600 hover:border-sand-300 hover:bg-sand-50'
              )}
            >
              {st || 'All'}
              <span className={cn('rounded-full px-1.5 text-xs tabular-nums', active ? 'bg-white/25' : 'bg-sand-100 text-slate-500')}>
                {n ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <MasterShell
        title="Search DO"
        list={list}
        searchPlaceholder="Booking No, DO No, party, vessel, voyage…"
        onAdd={() => navigate(`${BOOKING_BASE}/new`)}
        actions={
          <>
            <Button
              variant="outline"
              onClick={toExcel}
              disabled={exporting || list.total === 0}
              title="Export every booking that matches the filters"
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} Excel
            </Button>
          </>
        }
      >
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <tr>
                <TH className="w-8">
                  <input
                    type="checkbox"
                    aria-label="Tick all bookings on this page"
                    checked={allOnPage}
                    onChange={togglePage}
                    disabled={pageIds.length === 0}
                    className="h-4 w-4 cursor-pointer"
                  />
                </TH>
                <TH className="w-24">Actions</TH>
                <TH>Booking No</TH>
                <TH>DO No</TH>
                <TH>Booking Date</TH>
                <TH>Booking Party</TH>
                <TH>POL → POD</TH>
                <TH>Vessel / Voyage</TH>
                <TH>Containers</TH>
                <TH>Status</TH>
                <TH>Rate Agreed By</TH>
              </tr>
            </THead>
            <TBody>
              {list.data.map((b) => {
                const first = b.lines[0];
                return (
                  <TR key={b._id} className={cn('cursor-pointer', ticked.includes(b._id) && 'bg-brand-50/60 hover:bg-brand-50')} onClick={() => navigate(`${BOOKING_BASE}/${b._id}/view`)}>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Tick booking ${b.bookingNo}`}
                        checked={ticked.includes(b._id)}
                        onChange={() => toggle(b._id)}
                        className="h-4 w-4 cursor-pointer"
                      />
                    </TD>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <RowActions
                        onEdit={() => navigate(`${BOOKING_BASE}/${b._id}`)}
                        onDelete={isAdmin ? () => setToDelete(b) : undefined}
                      />
                    </TD>
                    <TD className="font-mono font-medium">{b.bookingNo}</TD>
                    <TD className="font-mono">{b.doNo || '—'}</TD>
                    <TD className="whitespace-nowrap">{fmtDate(b.bookingDate)}</TD>
                    <TD>{b.bookingParty?.partyName || '—'}</TD>
                    <TD className="min-w-[10rem] whitespace-normal">
                      {b.portOfLoading?.place?.name || '—'} → {b.portOfDestination?.place?.name || '—'}
                    </TD>
                    <TD>
                      {first ? (
                        <>
                          <div>{first.vessel?.vesselName || '—'}</div>
                          <div className="text-xs text-muted-foreground">
                            {first.voyage}{b.lines.length > 1 ? ` · +${b.lines.length - 1} line(s)` : ''}
                          </div>
                        </>
                      ) : '—'}
                    </TD>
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
                    <TD><StatusPill status={b.status} /></TD>
                    <TD>{b.rateAgreedBy?.name || '—'}</TD>
                  </TR>
                );
              })}
              {!list.loading && list.data.length === 0 && (
                <tr>
                  <td colSpan={11} className="p-0">
                    <EmptyState icon={CalendarCheck}>
                      {list.search || params.from || params.to || params.status
                        ? 'No bookings match these filters.'
                        : 'No bookings yet. Click ADD NEW to create one.'}
                    </EmptyState>
                  </td>
                </tr>
              )}
            </TBody>
          </Table>
        </div>
      </MasterShell>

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
