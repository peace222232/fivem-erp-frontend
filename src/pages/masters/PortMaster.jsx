import { useEffect, useMemo, useState } from 'react';
import { Anchor, Loader2, MapPin } from 'lucide-react';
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

export const PORT_TYPES = ['Sea Port', 'ICD'];
const CODE_RE = /^[A-Z0-9][A-Z0-9 -]{0,11}$/;
const EMPTY = { code: '', name: '', type: '', country: '' };

export const portTypeBadge = (type) => <Badge variant={type === 'ICD' ? 'warning' : 'default'}>{type}</Badge>;

function PortForm({ open, onClose, onSaved, api, record }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(record ? { code: record.code, name: record.name, type: record.type, country: record.country || '' } : EMPTY);
    setErrors({});
    setServerError('');
  }, [open, record]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const code = form.code.trim().toUpperCase();
    const errs = {};
    if (!code) errs.code = 'Code is required';
    else if (!CODE_RE.test(code)) errs.code = 'Letters, digits, spaces and dashes only (max 12)';
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!form.type) errs.type = 'Choose Sea Port or ICD';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const body = { ...form, code };
      const saved = record ? await api.update(record._id, body) : await api.create(body);
      toast.success(`${saved.code} – ${saved.name} ${record ? 'updated' : 'created'}`);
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
      title={record ? `Edit ${record.code} – ${record.name}` : 'New Port / ICD'}
      description={record ? undefined : 'Use the UN/LOCODE where there is one, e.g. INNSA for Nhava Sheva.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="port-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="port-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Code" htmlFor="portCode" required error={errors.code}>
          <Input id="portCode" value={form.code} onChange={set('code')} maxLength={12} className="font-mono uppercase" autoFocus />
        </FormField>
        <FormField label="Name" htmlFor="portName" required error={errors.name}>
          <Input id="portName" value={form.name} onChange={set('name')} maxLength={100} className="uppercase" />
        </FormField>
        <FormField label="Type" htmlFor="portType" required error={errors.type}>
          <Select id="portType" value={form.type} onChange={set('type')}>
            <option value="">Select type…</option>
            {PORT_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Country" htmlFor="portCountry">
          <Input id="portCountry" value={form.country} onChange={set('country')} maxLength={60} />
        </FormField>
      </form>
    </Dialog>
  );
}

export default function PortMaster() {
  const [typeFilter, setTypeFilter] = useState('');
  // Same CRUD calls, with the type filter added to every list request.
  const api = useMemo(() => {
    const base = resource('ports');
    return { ...base, list: (params) => base.list({ ...params, type: typeFilter || undefined }) };
  }, [typeFilter]);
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
        title="Port Detail"
        icon={Anchor}
        list={list}
        searchPlaceholder="Search code, name, country…"
        actions={
          <Select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              list.setPage(1);
            }}
            className="w-36"
          >
            <option value="">All types</option>
            {PORT_TYPES.map((t) => (
              <option key={t} value={t}>{t === 'ICD' ? 'ICDs only' : 'Sea Ports only'}</option>
            ))}
          </Select>
        }
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
      >
        <Table>
          <THead>
            <tr>
              <TH className="w-32">Actions</TH>
              <TH>Code</TH>
              <TH>Name</TH>
              <TH>Type</TH>
              <TH>Country</TH>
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
                <TD className="font-mono">{p.code}</TD>
                <TD className="font-medium">{p.name}</TD>
                <TD>{portTypeBadge(p.type)}</TD>
                <TD>{p.country}</TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={5} className="p-0">
                  <EmptyState icon={MapPin}>
                  {list.search || typeFilter ? 'No ports match your search.' : 'No ports yet. Click Add New to create one.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <PortForm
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
        title="Delete this port?"
        message={
          toDelete
            ? `${toDelete.code} – ${toDelete.name} will be permanently deleted and removed from every agent that covers it. This cannot be undone.`
            : ''
        }
      />
    </>
  );
}
