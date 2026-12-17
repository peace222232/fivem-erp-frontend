import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, X, Handshake } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import EmptyState from '@/components/ui/empty-state';

const CODE_RE = /^[A-Z0-9][A-Z0-9 -]{0,11}$/;
const EMPTY = { agentCode: '', agentName: '', ports: [] };
const SHOWN_IN_ROW = 6;

const portLabel = (p) => `${p.code} – ${p.name}${p.type === 'ICD' ? ' (ICD)' : ''}`;

/** Search box + tick list of every port/ICD; the chosen ones show as removable chips. */
function PortPicker({ options, loading, value, onChange }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const chosen = useMemo(() => new Set(value), [value]);
  const byId = useMemo(() => new Map(options.map((p) => [p._id, p])), [options]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return options.filter(
      (p) => (!type || p.type === type) && (!s || p.code.toLowerCase().includes(s) || p.name.toLowerCase().includes(s))
    );
  }, [options, q, type]);

  const toggle = (id) => onChange(chosen.has(id) ? value.filter((v) => v !== id) : [...value, id]);

  return (
    <div className="space-y-2">
      <div className="flex min-h-9 flex-wrap gap-1 rounded-md border bg-slate-50 p-1.5">
        {value.length === 0 && <span className="px-1 py-0.5 text-xs text-muted-foreground">No ports chosen yet</span>}
        {value.map((id) => {
          const p = byId.get(id);
          return (
            <span key={id} className="inline-flex items-center gap-1 rounded bg-primary/15 py-0.5 pl-2 pr-1 text-xs text-brand-800">
              <span className="font-mono">{p ? p.code : '…'}</span>
              <button
                type="button"
                onClick={() => toggle(id)}
                className="rounded p-0.5 hover:bg-primary/20"
                aria-label={`Remove ${p ? portLabel(p) : 'port'}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a port or ICD…"
            className="pl-8"
            aria-label="Find a port or ICD"
          />
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-32" aria-label="Show type">
          <option value="">All</option>
          <option value="Sea Port">Sea Ports</option>
          <option value="ICD">ICDs</option>
        </Select>
      </div>

      <div className="max-h-56 overflow-y-auto overscroll-contain rounded-md border" role="group" aria-label="Ports and ICDs">
        {loading && (
          <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading ports…
          </p>
        )}
        {!loading && shown.length === 0 && <p className="p-3 text-sm text-muted-foreground">No port matches.</p>}
        {shown.map((p) => (
          <label key={p._id} className="flex cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-sm last:border-b-0 hover:bg-slate-50">
            <input type="checkbox" checked={chosen.has(p._id)} onChange={() => toggle(p._id)} className="h-4 w-4 accent-primary" />
            <span className="w-16 shrink-0 font-mono text-xs">{p.code}</span>
            <span className="flex-1 truncate">{p.name}</span>
            {p.type === 'ICD' && <span className="text-xs text-amber-700">ICD</span>}
          </label>
        ))}
      </div>
    </div>
  );
}

function AgentForm({ open, onClose, onSaved, api, record }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState([]);
  const [loadingPorts, setLoadingPorts] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      record
        ? { agentCode: record.agentCode, agentName: record.agentName, ports: (record.ports || []).map((p) => p._id) }
        : EMPTY
    );
    setErrors({});
    setServerError('');
    setLoadingPorts(true);
    http
      .get('/ports/options')
      .then((r) => setOptions(r.data.data))
      .catch((err) => setServerError(apiError(err, 'Could not load the port list')))
      .finally(() => setLoadingPorts(false));
  }, [open, record]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const agentCode = form.agentCode.trim().toUpperCase();
    const errs = {};
    if (!agentCode) errs.agentCode = 'Agent Code is required';
    else if (!CODE_RE.test(agentCode)) errs.agentCode = 'Letters, digits, spaces and dashes only (max 12)';
    if (!form.agentName.trim()) errs.agentName = 'Agent Name is required';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      const body = { ...form, agentCode };
      const saved = record ? await api.update(record._id, body) : await api.create(body);
      toast.success(`${saved.agentCode} – ${saved.agentName} ${record ? 'updated' : 'created'}`);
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
      title={record ? `Edit ${record.agentCode} – ${record.agentName}` : 'New Agent'}
      description="Tick every port / ICD this agent handles. Bookings will offer the agent only for those places."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="agent-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="agent-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Agent Code" htmlFor="agentCode" required error={errors.agentCode} hint="e.g. INNSA, DEHAM, AEJEA4">
          <Input id="agentCode" value={form.agentCode} onChange={set('agentCode')} maxLength={12} className="font-mono uppercase" autoFocus />
        </FormField>
        <FormField label="Agent Name" htmlFor="agentName" required error={errors.agentName}>
          <Input id="agentName" value={form.agentName} onChange={set('agentName')} maxLength={120} />
        </FormField>
        <FormField label={`Ports / ICDs covered (${form.ports.length})`} htmlFor="ports">
          <PortPicker
            options={options}
            loading={loadingPorts}
            value={form.ports}
            onChange={(ports) => setForm((f) => ({ ...f, ports }))}
          />
        </FormField>
      </form>
    </Dialog>
  );
}

export default function AgentMaster() {
  const api = useMemo(() => resource('agents'), []);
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
        title="Agent Detail"
        icon={Handshake}
        list={list}
        searchPlaceholder="Search agent, or a port it covers…"
        // One Agent Master for Mumbai and Dubai: only Admin adds, changes or deletes agents.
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
              {isAdmin && <TH className="w-32">Actions</TH>}
              <TH>Agent Code</TH>
              <TH>Agent Name</TH>
              <TH>Ports / ICDs covered</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((a) => (
              <TR key={a._id}>
                {isAdmin && (
                  <TD>
                    <RowActions
                      onEdit={() => {
                        setEditing(a);
                        setFormOpen(true);
                      }}
                      onDelete={() => setToDelete(a)}
                    />
                  </TD>
                )}
                <TD className="font-mono">{a.agentCode}</TD>
                <TD className="font-medium">{a.agentName}</TD>
                <TD>
                  <div className="flex flex-wrap gap-1">
                    {a.ports.slice(0, SHOWN_IN_ROW).map((p) => (
                      <span
                        key={p._id}
                        title={portLabel(p)}
                        className={`rounded px-1.5 py-0.5 font-mono text-xs ${p.type === 'ICD' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}
                      >
                        {p.code}
                      </span>
                    ))}
                    {a.ports.length > SHOWN_IN_ROW && (
                      <span className="px-1 py-0.5 text-xs text-muted-foreground">+{a.ports.length - SHOWN_IN_ROW} more</span>
                    )}
                    {a.ports.length === 0 && <span className="text-xs text-muted-foreground">None</span>}
                  </div>
                </TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 4 : 3} className="p-0">
                  <EmptyState icon={Handshake}>
                  {list.search ? 'No agent matches your search.' : 'No agents yet. Click Add New to create one.'}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <AgentForm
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
        title="Delete this agent?"
        message={toDelete ? `${toDelete.agentCode} – ${toDelete.agentName} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
