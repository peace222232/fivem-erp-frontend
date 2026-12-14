import { useEffect, useMemo, useState } from 'react';
import { Anchor, Building2, Loader2 } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import { PHONE_REGEX, EMAIL_REGEX } from '@/lib/validators';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import EmptyState from '@/components/ui/empty-state';

const EMPTY = { name: '', phone: '', email: '' };

// Same rule as the server: initials of the name, leaving out company forms (LLC, PTE, LTD…).
const SKIP = new Set([
  'LLC', 'LTD', 'LIMITED', 'PTE', 'PVT', 'PRIVATE', 'CO', 'COMPANY', 'INC', 'CORP', 'CORPORATION', 'FZCO', 'FZE', 'FZ',
  'LLP', 'PLC', 'SA', 'AG', 'BV', 'GMBH', 'THE', 'OF', 'AND',
]);
export function previewCarrierCode(name) {
  const words = String(name).toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const kept = words.filter((w) => !SKIP.has(w));
  const use = kept.length ? kept : words;
  if (!use.length) return '';
  return use.length === 1 ? use[0].slice(0, 3) : use.slice(0, 4).map((w) => w[0]).join('');
}

function CarrierForm({ open, onClose, onSaved, api, record }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(record ? { name: record.name, phone: record.phone, email: record.email } : EMPTY);
    setErrors({});
    setServerError('');
  }, [open, record]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };
  const code = previewCarrierCode(form.name);

  const submit = async (e) => {
    e.preventDefault();
    const body = { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim().toLowerCase() };
    const errs = {};
    if (!body.name) errs.name = 'Name is required';
    if (!body.phone) errs.phone = 'Phone is required';
    else if (!PHONE_REGEX.test(body.phone)) errs.phone = 'Digits, spaces, dashes and a leading + only (8–20 characters)';
    if (!body.email) errs.email = 'Email is required';
    else if (!EMAIL_REGEX.test(body.email)) errs.email = 'Not a valid email';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const saved = record ? await api.update(record._id, body) : await api.create(body);
      toast.success(`${saved.carrierCode} – ${saved.name} ${record ? 'updated' : 'created'}`);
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
      title={record ? `Edit ${record.carrierCode} – ${record.name}` : 'New Carrier'}
      description={record ? 'The code stays the same when the name changes.' : 'A carrier is a vessel operator.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="carrier-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="carrier-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Code" htmlFor="carrierCode"
          hint={record ? 'Made automatically; it does not change.' : 'Made automatically from the name. If it is taken, a number is added (e.g. OCL2).'}>
          <Input id="carrierCode" value={record ? record.carrierCode : code} placeholder="From the name" disabled className="font-mono" />
        </FormField>
        <FormField label="Name" htmlFor="carrierName" required error={errors.name}>
          <Input id="carrierName" value={form.name} onChange={set('name')} maxLength={100} autoFocus />
        </FormField>
        <FormField label="Phone" htmlFor="carrierPhone" required error={errors.phone}>
          <Input id="carrierPhone" type="tel" value={form.phone} onChange={set('phone')} maxLength={20} placeholder="+968 2412 3456" />
        </FormField>
        <FormField label="Email" htmlFor="carrierEmail" required error={errors.email}>
          <Input id="carrierEmail" type="email" value={form.email} onChange={set('email')} maxLength={120} />
        </FormField>
      </form>
    </Dialog>
  );
}

export default function CarrierMaster() {
  const api = useMemo(() => resource('carriers'), []);
  const list = useMasterList(api);
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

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

  const cols = isAdmin ? 5 : 4;
  return (
    <>
      <MasterShell
        title="Carrier Detail"
        icon={Building2}
        list={list}
        searchPlaceholder="Search code, name, phone, email…"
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
              <TH>Code</TH>
              <TH>Name</TH>
              <TH>Phone</TH>
              <TH>Email</TH>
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
                      onDelete={() => setToDelete(c)}
                    />
                  </TD>
                )}
                <TD className="font-mono font-semibold">{c.carrierCode}</TD>
                <TD className="font-medium">{c.name}</TD>
                <TD>{c.phone}</TD>
                <TD>{c.email}</TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={cols} className="p-0">
                  <EmptyState icon={Anchor}>
                  {list.search
                    ? 'No carriers match your search.'
                    : isAdmin
                      ? 'No carriers yet. Click Add New to create one.'
                      : 'No carriers yet. An Admin can add them.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <CarrierForm
        open={formOpen}
        record={editing}
        api={api}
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
        title="Delete this carrier?"
        message={toDelete ? `${toDelete.carrierCode} – ${toDelete.name} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
