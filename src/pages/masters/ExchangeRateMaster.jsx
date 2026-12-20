import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, History, Loader2, Save } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useAuth, useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';
import RowActions from '@/components/master/RowActions';
import ListPagination from '@/components/list/ListPagination';

const RATE_RE = /^\d{1,8}(\.\d{1,4})?$/;
// Highest rate and an example for the branch: below 1,000 for INR and AED, much higher for rials.
const bigRate = (b) => b.maxRate > 1000;
const example = (b) => (bigRate(b) ? '650000' : '85.25');
const rateError = (v, b) => {
  const s = String(v).trim();
  if (!s) return 'Enter the rate';
  if (!RATE_RE.test(s) || Number(s) < 1) return `A number like ${example(b)} (${bigRate(b) ? 'no commas, ' : ''}up to 4 decimals)`;
  if (Number(s) > b.maxRate) return `Rate must be below ${b.maxRate.toLocaleString('en-US')}`;
  return '';
};
const fmtRate = (n) => Number(n).toLocaleString(Number(n) >= 1000 ? 'en-US' : 'en-IN', { minimumFractionDigits: Number(n) >= 1000 ? 0 : 2, maximumFractionDigits: 4 });
const inverse = (n) => (n ? (1 / n).toFixed(n >= 1000 ? 10 : 6) : '');

function EditRate({ record, onClose, onSaved }) {
  const branch = useBranch();
  const ccy = branch.cur; // INR in Mumbai, AED in Dubai, IRR in Bandar Abbas
  const toast = useToast();
  const [rate, setRate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (record) {
      setRate(String(record.usdInr));
      setError('');
    }
  }, [record]);

  const submit = async (e) => {
    e.preventDefault();
    const err = rateError(rate, branch);
    if (err) return setError(err);
    setBusy(true);
    try {
      await http.put(`/exchange-rates/${record._id}`, { usdInr: Number(rate) });
      toast.success(`Rate for ${fmtDate(record.date)} changed to ${rate}`);
      onSaved();
    } catch (ex) {
      setError(apiError(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(record)}
      onClose={busy ? undefined : onClose}
      title={record ? `Edit rate – ${fmtDate(record.date)}` : ''}
      description="Invoices already made keep the rate they were made with."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="rate-edit" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Save
          </Button>
        </>
      }
    >
      <form id="rate-edit" onSubmit={submit} noValidate>
        <FormField label={`1 USD = ? ${ccy}`} htmlFor="rate-edit-input" required error={error}>
          <Input id="rate-edit-input" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" maxLength={bigRate(branch) ? 13 : 8} autoFocus />
        </FormField>
      </form>
    </Dialog>
  );
}

export default function ExchangeRateMaster() {
  const { isAdmin, canAccounts } = useAuth();
  const branch = useBranch();
  const ccy = branch.cur;
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [res, setRes] = useState({ data: [], total: 0, pages: 1, current: null });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [date, setDate] = useState(todayISO());
  const [rate, setRate] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await http.get('/exchange-rates', { params: { page, limit } }).then((r) => r.data);
      if (data.data.length === 0 && page > 1) setPage(page - 1);
      else setRes(data);
    } catch (err) {
      setLoadError(apiError(err, 'Could not load the rates'));
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    const err = !date ? 'Pick the date' : date > todayISO() ? 'The date cannot be in the future' : rateError(rate);
    if (err) return setFormError(err);
    setSaving(true);
    setFormError('');
    try {
      await http.post('/exchange-rates', { date, usdInr: Number(rate) });
      toast.success(`Rate for ${fmtDate(date)} saved: 1 USD = ${rate} ${ccy}`);
      setRate('');
      setDate(todayISO());
      if (page === 1) load();
      else setPage(1);
    } catch (ex) {
      setFormError(apiError(ex));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const r = await http.delete(`/exchange-rates/${toDelete._id}`).then((x) => x.data);
      toast.success(r.message);
      setToDelete(null);
      load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const cur = res.current;

  return (
    <div className="animate-fade-in space-y-4">
      <SectionCard
        title="Today's rate"
        description={`USD → ${ccy}. Invoices use the rate of their bill date, or the last rate before it.`}
        icon={ArrowLeftRight}
        action={
          cur ? (
            cur.isSameDay ? <Badge variant="success">Updated today</Badge> : <Badge variant="warning">Not updated today</Badge>
          ) : (
            <Badge variant="danger">No rate yet</Badge>
          )
        }
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            {cur ? (
              <>
                <p className="text-3xl font-semibold tabular-nums">
                  1 USD = {fmtRate(cur.usdInr)} <span className="text-lg font-normal text-muted-foreground">{ccy}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  1 {ccy} = {inverse(cur.usdInr)} USD · rate of {fmtDate(cur.date)}
                  {cur.updatedBy?.name && ` · by ${cur.updatedBy.name}`}
                </p>
                {!cur.isSameDay && (
                  <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">
                    Today's rate is not entered yet, so invoices dated today use the rate of {fmtDate(cur.date)}.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {loading ? 'Loading…' : 'No rate has been entered yet. Invoices with $ charges need a rate.'}
              </p>
            )}
          </div>

          {canAccounts ? (
            <form onSubmit={save} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <FormField label="Date" htmlFor="rate-date" className="sm:w-40">
                <Input id="rate-date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
              </FormField>
              <FormField label={`1 USD = ? ${ccy}`} htmlFor="rate-new" required className="sm:w-40">
                <Input id="rate-new" value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" maxLength={bigRate(branch) ? 13 : 8} placeholder={`e.g. ${example(branch)}`} />
              </FormField>
              <Button type="submit" disabled={saving} className="sm:mt-5">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save rate
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">Only Accounts or Admin can enter the rate.</p>
          )}
        </div>
        {formError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
      </SectionCard>

      <div className="relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
          <History className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-base font-semibold text-foreground">Rate history</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{res.total}</span>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading" />}
        </div>
        {loadError && (
          <div className="border-b border-destructive/20 bg-destructive/10 px-5 py-2 text-sm text-destructive" role="alert">{loadError}</div>
        )}
        <Table>
          <THead>
            <tr>
              {canAccounts && <TH className="w-24">Actions</TH>}
              <TH>Date</TH>
              <TH className="text-right">1 USD = {ccy}</TH>
              <TH className="text-right">1 {ccy} = USD</TH>
              <TH>Entered by</TH>
              <TH>Last changed by</TH>
            </tr>
          </THead>
          <TBody>
            {res.data.map((r) => (
              <TR key={r._id}>
                {canAccounts && (
                  <TD>
                    <RowActions onEdit={() => setEditing(r)} onDelete={isAdmin ? () => setToDelete(r) : undefined} />
                  </TD>
                )}
                <TD className="whitespace-nowrap font-medium">{fmtDate(r.date)}</TD>
                <TD className="text-right font-semibold tabular-nums">{fmtRate(r.usdInr)}</TD>
                <TD className="text-right tabular-nums text-muted-foreground">{inverse(r.usdInr)}</TD>
                <TD>{r.createdBy?.name || '—'}</TD>
                <TD>{r.updatedBy?.name && r.updatedAt !== r.createdAt ? r.updatedBy.name : '—'}</TD>
              </TR>
            ))}
            {!loading && res.data.length === 0 && (
              <tr>
                <td colSpan={canAccounts ? 6 : 5} className="py-12 text-center text-sm text-muted-foreground">No rates yet.</td>
              </tr>
            )}
          </TBody>
        </Table>
        <ListPagination
          page={page}
          pages={res.pages}
          total={res.total}
          pageSize={limit}
          onPage={setPage}
          onPageSize={(n) => {
            setLimit(n);
            setPage(1);
          }}
          loading={loading}
          noun="rates"
        />
      </div>

      <EditRate
        record={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete rate?"
        message={toDelete ? `The rate for ${fmtDate(toDelete.date)} (${fmtRate(toDelete.usdInr)}) will be deleted. This cannot be undone.` : ''}
      />
    </div>
  );
}
