import { useEffect, useMemo, useState } from 'react';
import { BadgeDollarSign, BadgeIndianRupee, Loader2 } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import EmptyState from '@/components/ui/empty-state';

export const ROLE_OPTIONS = [
  { value: 'Salesperson', label: 'Salesperson', badge: 'default' },
  { value: 'Pricing', label: 'Pricing Person', badge: 'warning' },
  { value: 'Both', label: 'Salesperson & Pricing', badge: 'success' },
];
const roleOf = (value) => ROLE_OPTIONS.find((r) => r.value === value);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { name: '', designation: '', email: '', role: '' };

function PersonForm({ open, onClose, onSaved, api, record }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(record ? { name: record.name, designation: record.designation, email: record.email, role: record.role } : EMPTY);
    setErrors({});
    setServerError('');
  }, [open, record]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.designation.trim()) errs.designation = 'Designation is required';
    if (!form.email.trim()) errs.email = 'Email ID is required';
    else if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Not a valid email address';
    if (!form.role) errs.role = 'Choose a role';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const saved = record ? await api.update(record._id, form) : await api.create(form);
      toast.success(`${saved.employeeCode} – ${saved.name} ${record ? 'updated' : 'created'}`);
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
      title={record ? `Edit ${record.employeeCode} – ${record.name}` : 'New Salesperson / Pricing Person'}
      description={record ? undefined : 'Employee Code is generated automatically.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="sales-pricing-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="sales-pricing-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        {record && (
          <FormField label="Employee Code" htmlFor="employeeCode" hint="Generated automatically; cannot be changed">
            <Input id="employeeCode" value={record.employeeCode} readOnly disabled className="font-mono" />
          </FormField>
        )}
        <FormField label="Name" htmlFor="spName" required error={errors.name}>
          <Input id="spName" value={form.name} onChange={set('name')} maxLength={100} autoFocus />
        </FormField>
        <FormField label="Designation" htmlFor="spDesignation" required error={errors.designation} hint="e.g. Sales Manager, Pricing Executive">
          <Input id="spDesignation" value={form.designation} onChange={set('designation')} maxLength={100} />
        </FormField>
        <FormField label="Email ID" htmlFor="spEmail" required error={errors.email}>
          <Input id="spEmail" type="email" value={form.email} onChange={set('email')} autoComplete="off" />
        </FormField>
        <FormField label="Role" htmlFor="spRole" required error={errors.role} hint="Who this person can be chosen as in bookings">
          <Select id="spRole" value={form.role} onChange={set('role')}>
            <option value="">Select role…</option>
            {ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </Select>
        </FormField>
      </form>
    </Dialog>
  );
}

export default function SalesPricingMaster() {
  const api = useMemo(() => resource('sales-pricing'), []);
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

  return (
    <>
      <MasterShell
        title="Sales & Pricing Detail"
        icon={BadgeDollarSign}
        list={list}
        searchPlaceholder="Search code, name, designation, email…"
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
      >
        <Table>
          <THead>
            <tr>
              <TH className="w-32">Actions</TH>
              <TH>Employee Code</TH>
              <TH>Name</TH>
              <TH>Designation</TH>
              <TH>Email ID</TH>
              <TH>Role</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((p) => (
              <TR key={p._id}>
                <TD>
                  <RowActions
                    onEdit={() => {
                      setEditing(p);
                      setFormOpen(true);
                    }}
                    onDelete={isAdmin ? () => setToDelete(p) : undefined}
                  />
                </TD>
                <TD className="font-mono">{p.employeeCode}</TD>
                <TD className="font-medium">{p.name}</TD>
                <TD>{p.designation}</TD>
                <TD>{p.email}</TD>
                <TD>
                  <Badge variant={roleOf(p.role)?.badge}>{roleOf(p.role)?.label || p.role}</Badge>
                </TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={6} className="p-0">
                  <EmptyState icon={BadgeIndianRupee}>
                  {list.search ? 'No one matches your search.' : 'No salespersons or pricing persons yet. Click Add New to create one.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <PersonForm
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
        title="Delete this person?"
        message={toDelete ? `${toDelete.employeeCode} – ${toDelete.name} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
