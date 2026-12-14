import { useEffect, useMemo, useState } from 'react';
import { Download, FileUp, Loader2, Ship } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { isValidIMO } from '@/lib/validators';
import { apiError } from '@/lib/utils';
import { downloadVesselList } from '@/lib/vesselExcel';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import VesselImportDialog from '@/components/master/VesselImportDialog';

const EMPTY = { vesselCode: '', vesselName: '', imoCode: '' };

function VesselForm({ open, onClose, onSaved, api, record }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(record ? { vesselCode: record.vesselCode, vesselName: record.vesselName, imoCode: record.imoCode || '' } : EMPTY);
    setErrors({});
    setServerError('');
  }, [open, record]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.vesselCode.trim()) errs.vesselCode = 'Vessel Code is required';
    if (!form.vesselName.trim()) errs.vesselName = 'Vessel Name is required';
    if (form.imoCode.trim() && !isValidIMO(form.imoCode)) errs.imoCode = 'Not a valid IMO number (7 digits with check digit)';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const saved = record ? await api.update(record._id, form) : await api.create(form);
      toast.success(`Vessel ${saved.vesselName} ${record ? 'updated' : 'created'}`);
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
      title={record ? `Edit Vessel – ${record.vesselName}` : 'New Vessel'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="vessel-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create Vessel'}
          </Button>
        </>
      }
    >
      <form id="vessel-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Vessel Code" htmlFor="vesselCode" required error={errors.vesselCode} hint="Call sign or internal code">
          <Input id="vesselCode" value={form.vesselCode} onChange={set('vesselCode')} className="uppercase" autoFocus />
        </FormField>
        <FormField label="Vessel Name" htmlFor="vesselName" required error={errors.vesselName}>
          <Input id="vesselName" value={form.vesselName} onChange={set('vesselName')} className="uppercase" />
        </FormField>
        <FormField label="IMO Code" htmlFor="imoCode" error={errors.imoCode} hint="7 digits, e.g. 9354662">
          <Input id="imoCode" value={form.imoCode} onChange={set('imoCode')} inputMode="numeric" maxLength={11} />
        </FormField>
      </form>
    </Dialog>
  );
}

export default function VesselMaster() {
  const api = useMemo(() => resource('vessels'), []);
  const list = useMasterList(api);
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const { data } = await http.get('/vessels/export', { timeout: 60000 }).then((r) => r.data);
      if (!data.length) {
        toast.error('There are no vessels to export yet');
        return;
      }
      await downloadVesselList(data);
    } catch (err) {
      toast.error(apiError(err, 'Export failed'));
    } finally {
      setExporting(false);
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
        title="Vessel Detail"
        icon={Ship}
        list={list}
        searchPlaceholder="Search code, name, IMO…"
        actions={
          <>
            <Button variant="outline" onClick={exportExcel} disabled={exporting}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Export
            </Button>
            {isAdmin && (
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <FileUp className="h-4 w-4" />
                Import Excel
              </Button>
            )}
          </>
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
              <TH>Vessel Code</TH>
              <TH>Vessel Name</TH>
              <TH>IMO Code</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((v) => (
              <TR key={v._id}>
                <TD>
                  <RowActions
                    onEdit={() => {
                      setEditing(v);
                      setFormOpen(true);
                    }}
                    onDelete={isAdmin ? () => setToDelete(v) : undefined}
                  />
                </TD>
                <TD className="font-mono">{v.vesselCode}</TD>
                <TD className="font-medium">{v.vesselName}</TD>
                <TD className="font-mono">{v.imoCode || <span className="text-slate-300">—</span>}</TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={4} className="py-12 text-center text-sm text-muted-foreground">
                  {list.search ? 'No vessels match your search.' : 'No vessels yet. Click Add New to create one.'}
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <VesselForm
        open={formOpen}
        record={editing}
        api={api}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          list.reload();
        }}
      />

      {isAdmin && (
        <VesselImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImported={list.reload} />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Vessel?"
        message={toDelete ? `${toDelete.vesselCode} – ${toDelete.vesselName} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
