import { useEffect, useMemo, useState } from 'react';
import { Coins, ListPlus, Loader2 } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { useAuth, useBranch } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';

export const UNITS = [
  { value: 'CONT', text: 'CONT – per container' },
  { value: 'DOCS', text: 'DOCS – once per BL' },
];
export const CURRENCIES = [
  { value: 'C', text: 'C – local currency' }, // shown as INR (Mumbai) or AED (Dubai) below
  { value: '$', text: '$ – US dollar' },
];
const EMPTY = { code: '', description: '', unit: 'CONT', currency: 'C', gstPercent: '18', sacCode: '', isActive: true, isOceanFreight: false };

function ChargeForm({ open, onClose, onSaved, api, record, nextCode }) {
  const toast = useToast();
  // Mumbai: GST % and SAC code. Dubai: VAT % (starts at 5) and no SAC code.
  const branch = useBranch();
  const vat = branch.isVat;
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      record
        ? {
            code: record.code,
            description: record.description,
            unit: record.unit,
            currency: record.currency,
            gstPercent: String(record.gstPercent ?? 0),
            sacCode: record.sacCode || '',
            isActive: record.isActive,
            isOceanFreight: record.isOceanFreight,
          }
        : { ...EMPTY, gstPercent: String(branch.defaultTaxPercent ?? 18) }
    );
    setErrors({});
    setServerError('');
  }, [open, record]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    const code = form.code.trim().toUpperCase();
    if (record && !code) errs.code = 'Code is required';
    else if (code && !/^[A-Z0-9-]{2,12}$/.test(code)) errs.code = 'Letters, digits and dashes only (2 to 12)';
    if (!form.description.trim()) errs.description = 'Description is required';
    const gst = form.gstPercent.trim() === '' ? 0 : Number(form.gstPercent);
    if (!Number.isFinite(gst) || gst < 0 || gst > 40) errs.gstPercent = 'Between 0 and 40';
    if (form.sacCode.trim() && !/^\d{6}$/.test(form.sacCode.trim())) errs.sacCode = 'SAC Code is 6 digits';
    if (form.isOceanFreight && !form.isActive) errs.isActive = 'The Ocean Freight charge must stay active';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const body = { ...form, code, gstPercent: gst, sacCode: form.sacCode.trim() };
      const saved = record ? await api.update(record._id, body) : await api.create(body);
      toast.success(`Charge ${saved.code} – ${saved.description} ${record ? 'updated' : 'added'}`);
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
      title={record ? `Edit Charge – ${record.code}` : 'New Charge'}
      description="The rate is typed on each invoice. This sets how the charge is billed."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="charge-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Add charge'}
          </Button>
        </>
      }
    >
      <form id="charge-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField
            label="Code"
            htmlFor="ch-code"
            required={Boolean(record)}
            error={errors.code}
            hint={record ? undefined : `Leave blank for ${nextCode || 'the next code'}`}
          >
            <Input id="ch-code" value={form.code} onChange={set('code')} className="uppercase" maxLength={12} placeholder={record ? '' : nextCode} />
          </FormField>
          <FormField label="Description" htmlFor="ch-desc" required error={errors.description} className="sm:col-span-2">
            <Input id="ch-desc" value={form.description} onChange={set('description')} className="uppercase" maxLength={80} autoFocus />
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label="Units" htmlFor="ch-unit" required hint="CONT is multiplied by the number of containers on the BL">
            <Select id="ch-unit" value={form.unit} onChange={set('unit')}>
              {UNITS.map((u) => <option key={u.value} value={u.value}>{u.text}</option>)}
            </Select>
          </FormField>
          <FormField label="Currency (ct)" htmlFor="ch-cur" required hint={`$ lines use the day's USD → ${branch.cur} rate`}>
            <Select id="ch-cur" value={form.currency} onChange={set('currency')}>
              {CURRENCIES.map((c) => (
                <option key={c.value} value={c.value}>{c.value === 'C' ? `C – ${branch.cur} (local)` : c.text}</option>
              ))}
            </Select>
          </FormField>
          <FormField label={`${branch.taxWord} %`} htmlFor="ch-gst" error={errors.gstPercent} hint={vat ? `Usual VAT rate (${branch.defaultTaxPercent} or 0); can be changed on each invoice line` : 'Usual rate; can be changed on the invoice'}>
            <Input id="ch-gst" value={form.gstPercent} onChange={set('gstPercent')} inputMode="decimal" maxLength={5} />
          </FormField>
          {!vat && (
            <FormField label="SAC Code" htmlFor="ch-sac" error={errors.sacCode} hint="6 digits, printed on the invoice">
              <Input id="ch-sac" value={form.sacCode} onChange={set('sacCode')} inputMode="numeric" maxLength={6} />
            </FormField>
          )}
        </div>
        <div className="space-y-2 rounded-md border px-3 py-2.5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Active</p>
              <p className={errors.isActive ? 'text-xs text-red-600' : 'text-xs text-muted-foreground'}>
                {errors.isActive || 'Switched-off charges are not listed on new invoices.'}
              </p>
            </div>
            <Switch checked={form.isActive} onChange={(v) => setForm((f) => ({ ...f, isActive: v }))} aria-label="Active" className="mt-1" />
          </div>
          <div className="flex items-start justify-between gap-4 border-t pt-2">
            <div>
              <p className="text-sm font-medium">Ocean Freight line</p>
              <p className="text-xs text-muted-foreground">Filled from the DO's freight when the Paymode is Prepaid. Only one charge can be this.</p>
            </div>
            <Switch checked={form.isOceanFreight} onChange={(v) => setForm((f) => ({ ...f, isOceanFreight: v }))} aria-label="Ocean Freight line" className="mt-1" />
          </div>
        </div>
      </form>
    </Dialog>
  );
}

export default function IncomeMaster() {
  const [active, setActive] = useState('');
  const api = useMemo(() => {
    const base = resource('income-charges');
    return { ...base, list: (params) => base.list({ ...params, ...(active ? { active } : {}) }) };
  }, [active]);
  const list = useMasterList(api, { pageSize: 50 });
  const { isAdmin, canAccounts } = useAuth();
  const branch = useBranch();
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [loadingDefaults, setLoadingDefaults] = useState(false);
  const empty = list.counts?.all === 0;

  const loadDefaults = async () => {
    setLoadingDefaults(true);
    try {
      const res = await http.post('/income-charges/load-defaults').then((r) => r.data);
      toast.success(res.message);
      list.reload();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setLoadingDefaults(false);
    }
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

  return (
    <>
      <MasterShell
        title="Income Master"
        icon={Coins}
        list={list}
        searchPlaceholder={branch.isVat ? 'Search code, description…' : 'Search code, description, SAC…'}
        actions={
          <>
            <Select value={active} onChange={(e) => setActive(e.target.value)} aria-label="Show" className="w-36">
              <option value="">All charges</option>
              <option value="true">Active only</option>
              <option value="false">Switched off</option>
            </Select>
            {empty && canAccounts && (
              <Button variant="outline" onClick={loadDefaults} disabled={loadingDefaults}>
                {loadingDefaults ? <Loader2 className="h-4 w-4 animate-spin" /> : <ListPlus className="h-4 w-4" />}
                Load starting list
              </Button>
            )}
          </>
        }
        onAdd={
          canAccounts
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
              {canAccounts && <TH className="w-24">Actions</TH>}
              <TH>Code</TH>
              <TH>Description</TH>
              <TH>Units</TH>
              <TH>ct</TH>
              <TH className="text-right">{branch.taxWord} %</TH>
              {!branch.isVat && <TH>SAC Code</TH>}
              <TH>Status</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((c) => (
              <TR key={c._id} className={c.isActive ? undefined : 'opacity-60'}>
                {canAccounts && (
                  <TD>
                    <RowActions
                      onEdit={() => {
                        setEditing(c);
                        setFormOpen(true);
                      }}
                      onDelete={isAdmin && !c.isOceanFreight ? () => setToDelete(c) : undefined}
                    />
                  </TD>
                )}
                <TD className="font-mono">{c.code}</TD>
                <TD className="font-medium">
                  {c.description}
                  {c.isOceanFreight && <Badge variant="info" className="ml-2">From DO</Badge>}
                </TD>
                <TD>{c.unit}</TD>
                <TD className="font-mono">{c.currency}</TD>
                <TD className="text-right tabular-nums">{c.gstPercent}</TD>
                {!branch.isVat && <TD className="font-mono">{c.sacCode || <span className="text-slate-300">—</span>}</TD>}
                <TD>{c.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="muted">Switched off</Badge>}</TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={canAccounts ? 8 : 7} className="py-12 text-center text-sm text-muted-foreground">
                  {list.search || active
                    ? 'No charges match.'
                    : canAccounts
                      ? 'No charges yet. Press "Load starting list" for the 43 usual charges, or Add New.'
                      : 'No charges yet. Accounts or Admin can add them.'}
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <ChargeForm
        open={formOpen}
        record={editing}
        api={api}
        nextCode={list.nextCode}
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
        title="Delete charge?"
        message={toDelete ? `${toDelete.code} – ${toDelete.description} will be permanently deleted. To only hide it from new invoices, edit it and switch it off instead.` : ''}
      />
    </>
  );
}
