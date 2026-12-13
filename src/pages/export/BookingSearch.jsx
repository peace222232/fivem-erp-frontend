import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileDown, FileText, Loader2, CalendarCheck } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { StatusPill } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import { BOOKING_STATUSES, containerSummary, fmtDate } from '@/lib/booking';
import { exportBookings } from '@/lib/bookingExcel';
import { downloadCro } from '@/lib/croPdf';
import MasterShell from '@/components/master/MasterShell';
import RowActions from '@/components/master/RowActions';
import BookingTabs, { BOOKING_BASE } from './BookingTabs';
import EmptyState from '@/components/ui/empty-state';

export default function BookingSearch() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [filters, setFilters] = useState({ from: '', to: '', status: '' });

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
  // Ticked bookings for the PDF (CRO) button, in the order they were ticked. Kept across pages.
  const [ticked, setTicked] = useState([]);
  const [makingPdf, setMakingPdf] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const setFilter = (k) => (e) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    list.setPage(1);
  };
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
    <div>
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
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-700">Status</span>
          <Select value={filters.status} onChange={setFilter('status')} className="w-36">
            <option value="">All</option>
            {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </label>
        {(filters.from || filters.to || filters.status) && (
          <Button variant="ghost" size="sm" onClick={() => { setFilters({ from: '', to: '', status: '' }); list.setPage(1); }}>
            Clear filters
          </Button>
        )}
        {datesWrong && <p className="pb-2 text-xs text-red-600">To Date is before From Date.</p>}
      </div>

      <MasterShell
        title="Search DO"
        list={list}
        searchPlaceholder="Booking No, DO No, party, vessel, voyage…"
        onAdd={() => navigate(`${BOOKING_BASE}/new`)}
        actions={
          <>
            {ticked.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setTicked([])}>Clear ticks</Button>
            )}
            <Button
              variant="outline"
              onClick={toPdf}
              disabled={makingPdf || ticked.length === 0}
              title={ticked.length ? 'Download the Container Release Order for the ticked bookings' : 'Tick one or more bookings first'}
            >
              {makingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              PDF{ticked.length ? ` (${ticked.length})` : ''}
            </Button>
            <Button variant="outline" onClick={toExcel} disabled={exporting || list.total === 0}>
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
                  <TR key={b._id} className="cursor-pointer" onClick={() => navigate(`${BOOKING_BASE}/${b._id}`)}>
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
                    <TD className="min-w-[7rem] whitespace-normal text-xs">{containerSummary(b.lines) || '—'}</TD>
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
