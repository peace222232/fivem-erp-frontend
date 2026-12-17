import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Boxes, History, Loader2 } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge, StatusPill } from '@/components/ui/badge';
import SearchSelect from '@/components/ui/search-select';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import { containerNoProblem } from '@/lib/validators';
import { SIZES, CONTAINER_TYPES, todayISO, toInputDate, fmtDate } from '@/lib/booking';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import EmptyState from '@/components/ui/empty-state';

export const CONTAINER_LINE = 'FIVEM SHIPPING';
const STATUSES = ['Available', 'Depot Out', 'Port In', 'Sailed'];
const newContainer = () => ({ containerNo: '', size: '20', containerType: '', depot: '', purchaseDate: '', inDate: todayISO() });

/** Where the container is now: Available, or Depot Out → Port In → Sailed for a booking. */
export const stageOf = (c) => (c.status !== 'Depot Out' ? 'Available' : c.sailDate ? 'Sailed' : c.portInDate ? 'Port In' : 'Depot Out');
const STAGE_DATE = { 'Depot Out': 'outDate', 'Port In': 'portInDate', Sailed: 'sailDate' };
const STAGE_PAGE = { 'Depot Out': '/export/container-depot-out', 'Port In': '/export/container-port-in' };

export const stockBadge = (c) => {
  const stage = stageOf(c);
  if (stage === 'Available') return <StatusPill status="Available" />;
  return (
    <StatusPill status={stage} title={c[STAGE_DATE[stage]] ? `${stage} on ${fmtDate(c[STAGE_DATE[stage]])}` : undefined}>
      {stage}{c.booking?.bookingNo ? ` · ${c.booking.bookingNo}` : ''}
    </StatusPill>
  );
};
/** The page that shows this container's booking at its stage. */
const stagePage = (c) =>
  STAGE_PAGE[stageOf(c)] ? `${STAGE_PAGE[stageOf(c)]}?booking=${c.booking._id}` : `/export/booking-shipment/${c.booking._id}/view`;

function ContainerForm({ open, onClose, onSaved, api, record, depotOptions }) {
  const toast = useToast();
  const [form, setForm] = useState(newContainer);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const isOut = record?.status === 'Depot Out';

  useEffect(() => {
    if (!open) return;
    setForm(
      record
        ? {
            containerNo: record.containerNo,
            size: record.size,
            containerType: record.containerType,
            depot: record.depot?._id || record.depot || '',
            purchaseDate: toInputDate(record.purchaseDate),
            inDate: toInputDate(record.inDate),
          }
        : newContainer()
    );
    setErrors({});
    setServerError('');
  }, [open, record]);

  const setValue = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };
  const set = (k) => (e) => setValue(k, e.target.value);

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...form, containerNo: form.containerNo.trim().toUpperCase() };
    const errs = {};
    const noProblem = containerNoProblem(body.containerNo);
    if (noProblem) errs.containerNo = noProblem;
    if (!body.size) errs.size = 'Choose the size';
    if (!body.containerType) errs.containerType = 'Choose the type';
    if (!body.depot) errs.depot = 'Choose the depot where the container is';
    if (!body.purchaseDate) errs.purchaseDate = 'Purchase Date is required';
    if (!body.inDate) errs.inDate = 'In Date is required';
    else if (body.purchaseDate && body.inDate < body.purchaseDate) errs.inDate = 'In Date cannot be before the Purchase Date';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const saved = record ? await api.update(record._id, body) : await api.create(body);
      toast.success(`Container ${saved.containerNo} ${record ? 'updated' : 'added'}`);
      onSaved();
    } catch (err) {
      setServerError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      title={record ? `Edit ${record.containerNo}` : 'New Container'}
      description={
        isOut
          ? `Out of the depot for booking ${record.booking?.bookingNo || ''}: number, size, type and depot are locked until it is put back.`
          : 'A new container is Available in its depot.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="container-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="container-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Container No" htmlFor="ctNo" required error={errors.containerNo} hint="4 letters and 7 digits, e.g. CBHU5781844">
          <Input id="ctNo" value={form.containerNo} onChange={set('containerNo')} maxLength={11} disabled={isOut}
            className="font-mono uppercase" autoFocus={!record} />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Size" htmlFor="ctSize" required error={errors.size}>
            <Select id="ctSize" value={form.size} onChange={set('size')} disabled={isOut}>
              {SIZES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="Type" htmlFor="ctType" required error={errors.containerType}>
            <Select id="ctType" value={form.containerType} onChange={set('containerType')} disabled={isOut}>
              <option value="">Select…</option>
              {CONTAINER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </FormField>
        </div>
        <FormField label="Depot" htmlFor="ctDepot" required error={errors.depot} hint="Where the container is now">
          <SearchSelect id="ctDepot" value={form.depot} onChange={(v) => setValue('depot', v)} options={depotOptions}
            placeholder="Type a depot or port name…" disabled={isOut} invalid={Boolean(errors.depot)}
            emptyText="No match. An Admin adds depots in Depot Master." />
        </FormField>
        <FormField label="Line" htmlFor="ctLine" hint="All containers are FIVEM's own">
          <Input id="ctLine" value={CONTAINER_LINE} disabled />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Purchase Date" htmlFor="ctPurchase" required error={errors.purchaseDate}>
            <Input id="ctPurchase" type="date" value={form.purchaseDate} onChange={set('purchaseDate')} />
          </FormField>
          <FormField label="In Date" htmlFor="ctIn" required error={errors.inDate} hint="Date it came into the depot">
            <Input id="ctIn" type="date" value={form.inDate} onChange={set('inDate')} />
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}

/** Every move of one container, in Mumbai and Dubai (both branches keep one history). */
function HistoryDialog({ containerNo, onClose }) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  useEffect(() => {
    if (!containerNo) return undefined;
    let alive = true;
    setState({ loading: true, data: null, error: '' });
    http
      .get(`/containers/history/${encodeURIComponent(containerNo)}`)
      .then((r) => alive && setState({ loading: false, data: r.data, error: '' }))
      .catch((err) => alive && setState({ loading: false, data: null, error: apiError(err, 'Could not load the history') }));
    return () => {
      alive = false;
    };
  }, [containerNo]);
  const d = state.data;
  return (
    <Dialog
      open={Boolean(containerNo)}
      onClose={onClose}
      title={`History of ${containerNo || ''}`}
      description={d ? `${d.size}' ${d.containerType} · every move in Mumbai and Dubai, oldest first` : undefined}
      className="max-w-4xl"
      footer={<Button variant="outline" onClick={onClose}>Close</Button>}
    >
      {state.loading && (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      )}
      {state.error && <p className="py-4 text-sm text-red-600">{state.error}</p>}
      {d && (
        <Table>
          <THead>
            <tr>
              <TH>Date</TH>
              <TH>Branch</TH>
              <TH>Event</TH>
              <TH>Details</TH>
              <TH>By</TH>
            </tr>
          </THead>
          <TBody>
            {d.events.map((e, i) => (
              <TR key={i}>
                <TD className="whitespace-nowrap">{fmtDate(e.date)}</TD>
                <TD>{e.branchName}</TD>
                <TD className="font-medium">{e.event}</TD>
                <TD className="min-w-[16rem] whitespace-normal">{e.detail}</TD>
                <TD className="text-xs">{e.by || '—'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </Dialog>
  );
}

export default function ContainerMaster() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState({ depot: '', size: '', type: '', status: '' });
  const api = useMemo(() => {
    const base = resource('containers');
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    return { ...base, list: (p) => base.list({ ...p, ...params }) };
  }, [filters]);
  const list = useMasterList(api);
  const [depots, setDepots] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [historyOf, setHistoryOf] = useState('');

  const showError = toast.error;
  useEffect(() => {
    http
      .get('/depots/options')
      .then((r) => setDepots(r.data.data))
      .catch((err) => showError(apiError(err, 'Could not load Depot Master')));
  }, [showError]);
  const depotOptions = useMemo(
    () => depots.map((d) => ({ value: d._id, label: d.name, hint: d.location ? `${d.location.name} (${d.location.code})` : '' })),
    [depots]
  );

  const setFilter = (k) => (e) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    list.setPage(1);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const res = await api.remove(toDelete._id);
      toast.success(res.message);
      setToDelete(null);
      list.reload();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const counts = list.counts || { available: 0, depotOut: 0, portIn: 0, sailed: 0 };
  const filtered = Object.values(filters).some(Boolean);
  const cols = isAdmin ? 10 : 9;
  const elsewhere = list.elsewhere || [];

  return (
    <>
      <MasterShell
        title="Container Detail"
        icon={Box}
        list={list}
        searchPlaceholder="Search container no…"
        onAdd={
          isAdmin
            ? () => {
                setEditing(null);
                setFormOpen(true);
              }
            : undefined
        }
      >
        <div className="flex flex-wrap items-end gap-3 border-b px-4 py-3">
          <label className="space-y-1 text-xs font-medium text-slate-600">
            <span className="block">Depot</span>
            <Select aria-label="Filter by depot" value={filters.depot} onChange={setFilter('depot')} className="w-64">
              <option value="">All depots</option>
              {depots.map((d) => (
                <option key={d._id} value={d._id}>{d.name}{d.location ? ` – ${d.location.name}` : ''}</option>
              ))}
            </Select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600">
            <span className="block">Size</span>
            <Select aria-label="Filter by size" value={filters.size} onChange={setFilter('size')} className="w-24">
              <option value="">All</option>
              {SIZES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600">
            <span className="block">Type</span>
            <Select aria-label="Filter by type" value={filters.type} onChange={setFilter('type')} className="w-24">
              <option value="">All</option>
              {CONTAINER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600">
            <span className="block">Status</span>
            <Select aria-label="Filter by status" value={filters.status} onChange={setFilter('status')} className="w-36">
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </label>
          <div className="ml-auto flex flex-wrap items-center gap-2 pb-1 text-sm">
            <Badge variant="success" dot>{counts.available} available</Badge>
            <Badge variant="info" dot>{counts.depotOut} depot out</Badge>
            <Badge variant="coral" dot>{counts.portIn || 0} port in</Badge>
            <Badge variant="default" dot>{counts.sailed || 0} sailed</Badge>
          </div>
        </div>
        {/* The same number at the other branch: view only. */}
        {elsewhere.map((e) => (
          <div
            key={`${e.branch}-${e.containerNo}`}
            className="flex items-center gap-2 border-b bg-amber-50/70 px-4 py-2 text-sm dark:bg-amber-500/10"
          >
            <span className="flex-1">
              <span className="font-mono font-semibold">{e.containerNo}</span> ({e.size}' {e.containerType}) is in{' '}
              <span className="font-semibold">{e.branchName}</span>
              {e.depot ? ` – ${e.depot}` : ''} ({e.stage}). Only {e.branchName} can work with it.
            </span>
            <Button variant="ghost" size="icon" title="History" aria-label={`History of ${e.containerNo}`} onClick={() => setHistoryOf(e.containerNo)}>
              <History className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Table>
          <THead>
            <tr>
              {isAdmin && <TH className="w-24">Actions</TH>}
              <TH>Container No</TH>
              <TH>Size</TH>
              <TH>Type</TH>
              <TH>Depot</TH>
              <TH>Line</TH>
              <TH>Purchase Date</TH>
              <TH>In Date</TH>
              <TH>Status</TH>
              <TH className="w-20">History</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((c) => (
              <TR key={c._id}>
                {isAdmin && (
                  <TD>
                    <RowActions
                      onEdit={() => {
                        setEditing(c);
                        setFormOpen(true);
                      }}
                      onDelete={c.status === 'Depot Out' ? undefined : () => setToDelete(c)}
                    />
                  </TD>
                )}
                <TD className="font-mono font-semibold">{c.containerNo}</TD>
                <TD>{c.size}</TD>
                <TD>{c.containerType}</TD>
                <TD className="min-w-[12rem] whitespace-normal">
                  {c.depot?.name || '—'}
                  {c.depot?.location && <span className="block text-xs text-muted-foreground">{c.depot.location.name}</span>}
                </TD>
                <TD className="text-xs">{c.line}</TD>
                <TD>{fmtDate(c.purchaseDate)}</TD>
                <TD>{fmtDate(c.inDate)}</TD>
                <TD>
                  {c.status === 'Depot Out' && c.booking ? (
                    <Link to={stagePage(c)} title="Open the booking at this step">
                      {stockBadge(c)}
                    </Link>
                  ) : (
                    stockBadge(c)
                  )}
                </TD>
                <TD>
                  <Button variant="ghost" size="icon" title="History" aria-label={`History of ${c.containerNo}`} onClick={() => setHistoryOf(c.containerNo)}>
                    <History className="h-4 w-4" />
                  </Button>
                </TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && elsewhere.length === 0 && (
              <tr>
                <td colSpan={cols} className="p-0">
                  <EmptyState icon={Boxes}>
                  {list.search || filtered
                    ? 'No containers match your search.'
                    : isAdmin
                      ? 'No containers yet. Click Add New to add one.'
                      : 'No containers yet. An Admin can add them.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <ContainerForm
        open={formOpen}
        record={editing}
        api={api}
        depotOptions={depotOptions}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          list.reload();
        }}
      />

      <HistoryDialog containerNo={historyOf} onClose={() => setHistoryOf('')} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete this container?"
        message={toDelete ? `Container ${toDelete.containerNo} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
