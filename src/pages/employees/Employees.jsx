import { useEffect, useMemo, useState } from 'react';
import { IdCard, Loader2, ShieldAlert } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import http, { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import MasterShell from '@/components/master/MasterShell';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import ResetPasswordDialog from '@/components/master/ResetPasswordDialog';

export const ROLES = [
  { value: 'Staff', badge: 'muted', text: 'Bookings, DO, BL, containers and invoices. Cannot approve invoices.' },
  { value: 'Accounts', badge: 'info', text: 'Everything Staff can do, plus approve invoices, enter payments, exchange rates and the Income Master.' },
  { value: 'Admin', badge: 'default', text: 'Everything, including employees, deleting records and undoing steps.' },
];
const roleOf = (r) => ROLES.find((x) => x.value === r) || ROLES[0];
export const RoleBadge = ({ role }) => <Badge variant={roleOf(role).badge}>{role}</Badge>;

const EMPTY = { name: '', email: '', role: 'Staff', isActive: true, password: '', confirm: '', portal: '' };

/** Every branch, to choose from ([{ code, name }]). */
function useAllBranches() {
  const [list, setList] = useState([]);
  useEffect(() => {
    http.get('/branches').then((r) => setList(r.data.branches)).catch(() => setList([]));
  }, []);
  return list;
}

const BRANCH_VARIANT = { DXB: 'warning', BND: 'success', MUN: 'violet' };

/** Two portals ticked before each login was limited to one: Admin must choose one of them. */
const hasTwoPortals = (u) => u.role !== 'Admin' && (u.branches?.length || 0) > 1;

/** Branch labels for a login (Admin: every branch). */
export function BranchBadges({ user, all }) {
  const codes = user.role === 'Admin' ? all.map((b) => b.code) : user.branches || [];
  return (
    <span className="flex flex-wrap gap-1">
      {codes.map((c) => (
        <Badge key={c} variant={BRANCH_VARIANT[c] || 'info'}>{all.find((b) => b.code === c)?.name || c}</Badge>
      ))}
    </span>
  );
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EmployeeForm({ open, onClose, onSaved, api, record, me, allBranches, here }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const isSelf = record && record._id === me?.id;

  useEffect(() => {
    if (!open) return;
    setForm(
      record
        ? { ...EMPTY, name: record.name, email: record.email, role: record.role, isActive: record.isActive, portal: record.branches?.length === 1 ? record.branches[0] : '' }
        : { ...EMPTY, portal: here || '' }
    );
    setErrors({});
    setServerError('');
  }, [open, record, here]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required';
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email; it is the login ID';
    if (form.role !== 'Admin' && !form.portal) errs.portal = 'Choose the portal this person works in';
    if (!record) {
      if (form.password.length < 6) errs.password = 'At least 6 characters';
      else if (form.password !== form.confirm) errs.confirm = 'Passwords do not match';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setServerError('');
    try {
      // Admin enters every portal; everyone else only their own.
      const branches = form.role === 'Admin' ? allBranches.map((b) => b.code) : [form.portal];
      const body = { name: form.name, email: form.email, role: form.role, branches };
      const saved = record
        ? await api.update(record._id, { ...body, isActive: form.isActive })
        : await api.create({ ...body, password: form.password });
      toast.success(`${saved.name} ${record ? 'updated' : 'can now log in'}`);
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
      title={record ? `Edit Employee – ${record.name}` : 'New Employee'}
      description={record ? undefined : 'They log in with this email and password.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="employee-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {record ? 'Save changes' : 'Create login'}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={submit} className="space-y-3" noValidate>
        {serverError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Name" htmlFor="emp-name" required error={errors.name}>
          <Input id="emp-name" value={form.name} onChange={set('name')} maxLength={80} autoFocus />
        </FormField>
        <FormField label="Email (login ID)" htmlFor="emp-email" required error={errors.email}>
          <Input id="emp-email" type="email" value={form.email} onChange={set('email')} autoComplete="off" maxLength={120} />
        </FormField>
        <FormField
          label="Role"
          htmlFor="emp-role"
          required
          hint={isSelf ? 'You cannot change your own role.' : roleOf(form.role).text}
        >
          <Select id="emp-role" value={form.role} onChange={set('role')} disabled={isSelf}>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.value}</option>)}
          </Select>
        </FormField>
        <FormField
          label="Portal"
          required
          error={errors.portal}
          hint={
            form.role === 'Admin'
              ? 'Admin can enter every portal. Give this role only to people who should see everything.'
              : 'The portals are separate: this person can open only the one chosen here.'
          }
        >
          <div role="radiogroup" aria-label="Portal" className="flex flex-wrap gap-2">
            {allBranches.map((b) => {
              const admin = form.role === 'Admin';
              const on = admin || form.portal === b.code;
              return (
                <label
                  key={b.code}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm',
                    on && 'border-primary bg-primary/10',
                    admin && 'cursor-not-allowed opacity-70'
                  )}
                >
                  <input
                    type={admin ? 'checkbox' : 'radio'}
                    name="emp-portal"
                    className="h-4 w-4 accent-primary"
                    checked={on}
                    disabled={admin}
                    onChange={() => setForm((f) => ({ ...f, portal: b.code }))}
                  />
                  {b.name}
                </label>
              );
            })}
          </div>
        </FormField>
        {record ? (
          <div className="flex items-start justify-between gap-4 rounded-md border px-3 py-2.5">
            <div>
              <p className="text-sm font-medium">Login active</p>
              <p className="text-xs text-muted-foreground">
                {isSelf ? 'You cannot switch off your own login.' : 'Switch off to stop this person logging in. Their name stays on old records.'}
              </p>
            </div>
            <Switch checked={form.isActive} onChange={(v) => setForm((f) => ({ ...f, isActive: v }))} disabled={isSelf} aria-label="Login active" className="mt-1 disabled:opacity-50" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Password" htmlFor="emp-pw" required error={errors.password} hint="At least 6 characters">
              <Input id="emp-pw" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
            </FormField>
            <FormField label="Confirm password" htmlFor="emp-pw2" required error={errors.confirm}>
              <Input id="emp-pw2" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
            </FormField>
          </div>
        )}
      </form>
    </Dialog>
  );
}

export default function Employees() {
  const api = useMemo(() => resource('users'), []);
  const { isAdmin, user } = useAuth();
  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border bg-card px-6 py-16 text-center">
        <ShieldAlert className="h-8 w-8 text-muted-foreground" />
        <p className="font-medium">Only Admin can manage employees.</p>
      </div>
    );
  }
  return <EmployeeList api={api} me={user} />;
}

function EmployeeList({ api, me }) {
  const list = useMasterList(api);
  const { branch } = useAuth();
  const allBranches = useAllBranches();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toReset, setToReset] = useState(null);
  const counts = list.roleCounts || {};

  return (
    <>
      <MasterShell
        title={`Employees – ${branch?.name || ''}`}
        icon={IdCard}
        list={list}
        searchPlaceholder="Search name, email, role…"
        actions={
          <div className="hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
            {ROLES.map((r) => (
              <span key={r.value} className="rounded-md border px-2 py-1">
                {r.value} <b className="text-foreground">{counts[r.value] ?? 0}</b>
              </span>
            ))}
          </div>
        }
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
      >
        <Table>
          <THead>
            <tr>
              <TH className="w-28">Actions</TH>
              <TH>Name</TH>
              <TH>Email (login ID)</TH>
              <TH>Role</TH>
              <TH>Portal</TH>
              <TH>Login</TH>
              <TH>Added on</TH>
            </tr>
          </THead>
          <TBody>
            {list.data.map((u) => (
              <TR key={u._id} className={u.isActive ? undefined : 'opacity-60'}>
                <TD>
                  <RowActions
                    onEdit={() => {
                      setEditing(u);
                      setFormOpen(true);
                    }}
                    onReset={() => setToReset(u)}
                    resetLabel="Change password"
                  />
                </TD>
                <TD className="font-medium">
                  {u.name}
                  {u._id === me?.id && <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>}
                </TD>
                <TD className="font-mono text-xs">{u.email}</TD>
                <TD><RoleBadge role={u.role} /></TD>
                <TD>
                  <BranchBadges user={u} all={allBranches} />
                  {hasTwoPortals(u) && <p className="mt-1 text-xs text-red-600">More than one portal: press Edit and choose one.</p>}
                </TD>
                <TD>{u.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="danger">Switched off</Badge>}</TD>
                <TD className="whitespace-nowrap">{fmtDate(u.createdAt)}</TD>
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                  {list.search ? 'No employees match your search.' : `No one can enter ${branch?.name || 'this branch'} yet. Click Add New to create a login.`}
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <EmployeeForm
        open={formOpen}
        record={editing}
        api={api}
        me={me}
        allBranches={allBranches}
        here={branch?.code}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          list.reload();
        }}
      />

      <ResetPasswordDialog
        open={Boolean(toReset)}
        record={toReset}
        api={api}
        title="Change password"
        description={toReset ? `${toReset.name} (${toReset.email}) will have to log in again with the new password.` : ''}
        onClose={() => setToReset(null)}
        onSaved={() => setToReset(null)}
      />
    </>
  );
}
