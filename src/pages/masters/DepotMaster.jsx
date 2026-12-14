import { useEffect, useMemo, useState } from 'react';
import { Loader2, Warehouse } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import SearchSelect from '@/components/ui/search-select';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import { PHONE_REGEX, EMAIL_REGEX } from '@/lib/validators';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import EmptyState from '@/components/ui/empty-state';

const EMPTY = { name: '', location: '', address: '', phone: '', email: '' };
const textareaClass =
  'flex min-h-[72px] w-full rounded-md border border-input bg-surface px-3 py-2 text-sm shadow-sm ' +
  'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function DepotForm({ open, onClose, onSaved, api, record, portOptions }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      record
        ? {
            name: record.name,
            location: record.location?._id || record.location || '',
            address: record.address || '',
            phone: record.phone || '',
            email: record.email || '',
          }
        : EMPTY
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
    const body = {
      name: form.name.trim(),
      location: form.location,
      address: form.address.trim(),
      phone: form.phone.trim(),
      email: form.email.trim().toLowerCase(),
    };
    const errs = {};
    if (!body.name) errs.name = 'Depot Name is required';
    if (!body.location) errs.location = 'Choose the port or ICD where the depot is';
    if (body.phone && !PHONE_REGEX.test(body.phone)) errs.phone = 'Digits, spaces, dashes and a leading + only (8–20 characters)';
    if (body.email && !EMAIL_REGEX.test(body.email)) errs.email = 'Not a valid email';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const saved = record ? await api.update(record._id, body) : await api.create(body);
      toast.success(`${saved.name} ${record ? 'updated' : 'created'}`);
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
      title={record ? `Edit ${record.name}` : 'New Depot'}
      description="Bookings only offer the depots at their Port of Loading."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="depot-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="depot-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Depot Name" htmlFor="depotName" required error={errors.name}>
          <Input id="depotName" value={form.name} onChange={set('name')} maxLength={100} className="uppercase" autoFocus />
        </FormField>
        <FormField label="Location (Port / ICD)" htmlFor="depotLocation" required error={errors.location}>
          <SearchSelect
            id="depotLocation"
            value={form.location}
            onChange={(v) => setValue('location', v)}
            options={portOptions}
            placeholder="Type a port or ICD name…"
            invalid={Boolean(errors.location)}
          />
        </FormField>
        <FormField label="Address" htmlFor="depotAddress">
          <textarea id="depotAddress" value={form.address} onChange={set('address')} maxLength={300} rows={2} className={textareaClass} />
        </FormField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Phone" htmlFor="depotPhone" error={errors.phone}>
            <Input id="depotPhone" type="tel" value={form.phone} onChange={set('phone')} maxLength={20} />
          </FormField>
          <FormField label="Email" htmlFor="depotEmail" error={errors.email}>
            <Input id="depotEmail" type="email" value={form.email} onChange={set('email')} maxLength={120} />
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}

export default function DepotMaster() {
  const api = useMemo(() => resource('depots'), []);
  const list = useMasterList(api);
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [ports, setPorts] = useState([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // toast.error keeps the same reference between renders (the toast object itself does not).
  const showError = toast.error;
  useEffect(() => {
    if (!isAdmin) return;
    http
      .get('/ports/options')
      .then((r) => setPorts(r.data.data))
      .catch((err) => showError(apiError(err, 'Could not load Port Master')));
  }, [isAdmin, showError]);
  const portOptions = useMemo(
    () => ports.map((p) => ({ value: p._id, label: p.name, hint: `${p.code} · ${p.type}` })),
    [ports]
  );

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

  const cols = isAdmin ? 7 : 6;
  return (
    <>
      <MasterShell
        title="Depot Detail"
        icon={Warehouse}
        list={list}
        searchPlaceholder="Search depot, location, phone…"
        onAdd={
          isAdmin
            ? () => {
                setEditing(null);
                setFormOpen(true);
              }
            : undefined
        }
      >
        <Table>
          <THead>
            <tr>
              {isAdmin && <TH className="w-24">Actions</TH>}
              <TH>Depot Name</TH>
              <TH>Location</TH>
              <TH>Containers</TH>
              <TH>Address</TH>
              <TH>Phone</TH>
              <TH>Email</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((d) => (
              <TR key={d._id}>
                {isAdmin && (
                  <TD>
                    <RowActions
                      onEdit={() => {
                        setEditing(d);
                        setFormOpen(true);
                      }}
                      onDelete={() => setToDelete(d)}
                    />
                  </TD>
                )}
                <TD className="font-medium">{d.name}</TD>
                <TD>
                  {d.location ? (
                    <>
                      {d.location.name} <span className="font-mono text-xs text-muted-foreground">{d.location.code}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </TD>
                <TD className="space-x-1">
                  <Badge variant={d.available ? 'success' : 'muted'}>{d.available} available</Badge>
                  {d.out > 0 && <Badge variant="info">{d.out} out</Badge>}
                </TD>
                <TD className="min-w-[12rem] whitespace-normal text-xs">{d.address || '—'}</TD>
                <TD>{d.phone || '—'}</TD>
                <TD>{d.email || '—'}</TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={cols} className="p-0">
                  <EmptyState icon={Warehouse}>
                  {list.search
                    ? 'No depots match your search.'
                    : isAdmin
                      ? 'No depots yet. Click Add New to create one.'
                      : 'No depots yet. An Admin can add them.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <DepotForm
        open={formOpen}
        record={editing}
        api={api}
        portOptions={portOptions}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          list.reload();
        }}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete this depot?"
        message={toDelete ? `${toDelete.name} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
