import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Loader2, Plus, Trash2 } from 'lucide-react';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { useAuth, useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, todayISO, toInputDate } from '@/lib/booking';
import { fmtEx, fmtMoney, paymentValue, round2 } from '@/lib/invoice';
import { letterheadCompany } from '@/lib/croPdf';

export const PAY_TYPES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'NEFT/RTGS', label: 'NEFT / RTGS' },
  { value: 'UPI', label: 'UPI' },
];
// Dubai and Bandar Abbas: no UPI, and NEFT / RTGS reads "Bank transfer".
const payTypesFor = (vat) => (vat ? PAY_TYPES.filter((t) => t.value !== 'UPI').map((t) => (t.value === 'NEFT/RTGS' ? { ...t, label: 'Bank transfer' } : t)) : PAY_TYPES);
const typeLabel = (v, vat) => payTypesFor(vat).find((t) => t.value === v)?.label || v;

const th = 'h-9 px-2 text-[11px]';
const td = 'px-2 py-1.5 text-[13px]';
const num = 'text-right tabular-nums';

/** A label and its box side by side, like the TransVision window. */
function Row({ label, htmlFor, children, className }) {
  return (
    <div className={cn('grid grid-cols-[7.5rem_1fr] items-center gap-2', className)}>
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-slate-600">{label}</label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
const ro = 'h-8 bg-muted/50 text-[13px]';
const box = 'h-8 text-[13px]';

const emptyPayment = (left, exRate, currency = 'INR') => ({
  payDate: todayISO(), payType: 'CASH', currency, fxRate: String(exRate || ''), amount: left > 0 ? String(left) : '', tds: '',
  bankName: '', accountNo: '', bankBranch: '', bankInfo: '', chequeNo: '', chequeDate: '', otherBranch: '', remarks: '',
});

/**
 * TransVision's payment window. Anyone enters payments ("Waiting for check"); Accounts or Admin tick them and
 * Approve, and only approved payments reduce the balance. Credit Status is set by Accounts or Admin.
 */
export default function PaymentDialog({ inv, open, onClose, onChanged, api = '/export-invoices' }) {
  const toast = useToast();
  const { user, isAdmin, canAccounts } = useAuth();
  // Mumbai: INR / USD with TDS. Dubai: AED / USD, no TDS. Bandar Abbas: IRR / USD, no TDS.
  const branch = useBranch();
  const { cur, decimals } = branch;
  const vat = branch.isVat;
  const sym = (n) => (cur === 'INR' ? `₹${fmtMoney(n)}` : `${cur} ${fmtMoney(n)}`);
  const [options, setOptions] = useState({ banks: [], branches: [], currencies: [cur, 'USD'] });
  const [credit, setCredit] = useState({ credit: 'NO CREDIT', creditDate: '' });
  const [remarks, setRemarks] = useState('');
  const [pay, setPay] = useState(() => emptyPayment(0, 0, cur));
  const [ticked, setTicked] = useState(new Set());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Invoices made before payments existed have no payments list.
  const payments = inv.payments || [];
  // What is still open: the invoice less every payment entered, approved or waiting.
  const left = useMemo(() => round2(inv.actualTotal - payments.reduce((s, p) => s + p.amount + p.tds, 0)), [inv, payments]);
  const waiting = payments.filter((p) => p.status === 'PENDING');

  useEffect(() => {
    if (!open) return;
    http.get(`${api}/payment-options`).then((r) => setOptions(r.data)).catch(() => {});
    setCredit({ credit: inv.credit, creditDate: toInputDate(inv.creditDate) || '' });
    setRemarks(inv.remarks || '');
    setPay(emptyPayment(left, inv.exRate, cur));
    setTicked(new Set());
    setError('');
    // Reset only when the window opens or another invoice is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inv._id]);

  if (!open) return null;
  const set = (k) => (e) => setPay((p) => ({ ...p, [k]: e.target.value }));
  // Switching currency re-fills the amount with what is left, in that currency.
  const changeCurrency = (e) => {
    const currency = e.target.value;
    setPay((p) => {
      const rate = Number(p.fxRate) || Number(inv.exRate) || 0;
      const amount = left <= 0 ? '' : currency === 'USD' ? (rate ? String(round2(left / rate)) : '') : String(left);
      return { ...p, currency, amount, tds: '' };
    });
  };
  const usd = pay.currency === 'USD';
  const inInr = paymentValue((Number(pay.amount) || 0) + (Number(pay.tds) || 0), usd ? Number(pay.fxRate) || 0 : 1, left, decimals);
  const creditChanged = credit.credit !== inv.credit || (credit.credit === 'CREDIT' && credit.creditDate !== (toInputDate(inv.creditDate) || ''));
  const branchName = options.branches.find((b) => b.code === inv.branch)?.name;
  const chosen = payments.filter((p) => ticked.has(p._id));
  const canDelete = chosen.length > 0 && chosen.every((p) =>
    p.status !== 'PENDING' ? isAdmin : canAccounts || String(p.createdBy?._id || p.createdBy) === String(user?.id));

  const run = async (name, fn) => {
    setBusy(name);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err?.response ? apiError(err) : err.message);
    } finally {
      setBusy('');
    }
  };
  const done = (data, keepForm) => {
    toast.success(data.message);
    setTicked(new Set());
    if (!keepForm) {
      const nextLeft = round2(data.invoice.actualTotal - (data.invoice.payments || []).reduce((s, p) => s + p.amount + p.tds, 0));
      setPay(emptyPayment(nextLeft, data.invoice.exRate, cur));
    }
    onChanged(data);
  };

  const insert = (e) => {
    e.preventDefault();
    run('insert', async () => {
      if (inInr <= 0) throw new Error(vat ? 'Enter the Payment Amount' : 'Enter the Payment Amount or the TDS Amount');
      if (inInr > left) throw new Error(`Payment${vat ? '' : ' + TDS'} (${sym(inInr)}) is more than what is left to pay: ${sym(left)}`);
      done(await http.post(`${api}/${inv._id}/payments`, pay).then((r) => r.data));
    });
  };
  const approve = () => run('approve', async () => {
    done(await http.post(`${api}/${inv._id}/payments/approve`, { ids: [...ticked] }).then((r) => r.data), true);
  });
  const remove = () => run('delete', async () => {
    done(await http.post(`${api}/${inv._id}/payments/delete`, { ids: [...ticked] }).then((r) => r.data), true);
    setConfirmDelete(false);
  });
  const saveCredit = () => run('credit', async () => {
    if (credit.credit === 'CREDIT' && !credit.creditDate) throw new Error('Enter the Credit Date (when payment is due)');
    done(await http.put(`${api}/${inv._id}/credit`, credit).then((r) => r.data), true);
  });
  const saveRemarks = () => run('remarks', async () => {
    const data = await http.put(`${api}/${inv._id}`, { remarks }).then((r) => r.data);
    done({ ...data, message: 'Remarks saved' }, true);
  });
  const tick = (id) => setTicked((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  const refLabel = pay.payType === 'NEFT/RTGS' ? 'UTR / Ref No' : pay.payType === 'UPI' ? 'UPI Ref No' : 'Cheque No';

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      className="max-w-6xl"
      title={`Payment – Invoice ${inv.invAct}`}
      description="Enter each payment, then Accounts ticks it and presses Approve. Only approved payments reduce the balance."
      footer={<Button variant="outline" onClick={onClose} disabled={Boolean(busy)}>Close</Button>}
    >
      <div className="space-y-4">
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

        {/* Invoice details, as at the top of the TransVision window */}
        <div className="grid gap-x-6 gap-y-2 md:grid-cols-3">
          <Row label="BL NO"><Input value={inv.blNo} readOnly className={ro} /></Row>
          <Row label="Party Name" className="md:col-span-2"><Input value={inv.partyName} readOnly className={ro} /></Row>
          <Row label="Invoice No"><Input value={inv.invAct} readOnly className={ro} /></Row>
          <Row label="Invoice Date"><Input value={fmtDate(inv.invoiceDate)} readOnly className={ro} /></Row>
          <Row label="EX.Rate"><Input value={fmtEx(inv.exRate) || ''} readOnly className={ro} /></Row>
          <Row label="Total Amount"><Input value={fmtMoney(inv.actualTotal)} readOnly className={cn(ro, 'font-semibold')} /></Row>
          {!vat && <Row label="TDS Amount"><Input value={fmtMoney(inv.tdsAmount)} readOnly className={ro} /></Row>}
          <Row label="Payment Amount"><Input value={fmtMoney(inv.paymentAmount)} readOnly className={ro} /></Row>
          <Row label="Balance Amount">
            <Input value={inv.balanceAmount > 0 ? fmtMoney(inv.balanceAmount) : 'Fully paid'} readOnly className={cn(ro, 'font-semibold')} />
          </Row>
          <Row label="Waiting for check" className="md:col-span-2">
            <span className="text-[13px] text-muted-foreground">
              {waiting.length
                ? `${waiting.length} payment(s), ${sym(waiting.reduce((s, p) => s + p.amount + p.tds, 0))} – not counted until Accounts approves`
                : 'None'}
            </span>
          </Row>
          <Row label="Remarks" htmlFor="pay-inv-remarks" className="md:col-span-3">
            <div className="flex gap-2">
              <textarea id="pay-inv-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} rows={2}
                className="min-h-[2.5rem] flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring" />
              <Button variant="outline" size="sm" onClick={saveRemarks} disabled={remarks === (inv.remarks || '') || Boolean(busy)}>Save remarks</Button>
            </div>
          </Row>
        </div>

        <div className="grid gap-x-6 gap-y-2 rounded-lg border px-3 py-2 md:grid-cols-2">
          <Row label="Branch"><Input value={`${inv.branch}${branchName ? ` – ${branchName}` : ''}`} readOnly className={ro} /></Row>
          <Row label="Invoice Header"><Input value={letterheadCompany().name} readOnly className={ro} /></Row>
        </div>

        {/* Payment entry */}
        <form onSubmit={insert} className="space-y-3 rounded-lg border p-3" noValidate>
          <div className="grid gap-x-6 gap-y-2 md:grid-cols-3">
            <Row label="Credit Status" htmlFor="pay-credit">
              <Select id="pay-credit" value={credit.credit} disabled={!canAccounts} className={box}
                onChange={(e) => setCredit((c) => ({ ...c, credit: e.target.value }))}>
                <option value="NO CREDIT">NO CREDIT</option>
                <option value="CREDIT">CREDIT</option>
              </Select>
            </Row>
            <Row label="Credit Date" htmlFor="pay-credit-date">
              <div className="flex gap-2">
                <Input id="pay-credit-date" type="date" value={credit.creditDate} min={toInputDate(inv.invoiceDate)} className={box}
                  disabled={!canAccounts || credit.credit !== 'CREDIT'} onChange={(e) => setCredit((c) => ({ ...c, creditDate: e.target.value }))} />
                {canAccounts && (
                  <Button type="button" variant="outline" size="sm" onClick={saveCredit} disabled={!creditChanged || Boolean(busy)}>Save</Button>
                )}
              </div>
            </Row>
            <Row label="Currency" htmlFor="pay-cur">
              <div className={cn('flex gap-2', decimals === 0 && 'flex-wrap')}>
                <Select id="pay-cur" value={pay.currency} onChange={changeCurrency} className={box}>
                  {(options.currencies || [cur, 'USD']).map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                {usd && <Input aria-label="EX.Rate for this payment" title="EX.Rate for this payment" value={pay.fxRate} onChange={set('fxRate')} inputMode="decimal" className={cn(box, decimals === 0 ? 'w-full' : 'w-24')} />}
              </div>
            </Row>

            <Row label="Bank Name" htmlFor="pay-bank"><Input id="pay-bank" value={pay.bankName} onChange={set('bankName')} maxLength={80} className={box} placeholder="Client's bank" /></Row>
            <Row label="A/c No" htmlFor="pay-acno"><Input id="pay-acno" value={pay.accountNo} onChange={set('accountNo')} maxLength={30} className={box} /></Row>
            <Row label="Branch" htmlFor="pay-bbranch"><Input id="pay-bbranch" value={pay.bankBranch} onChange={set('bankBranch')} maxLength={80} className={box} placeholder="Client's bank branch" /></Row>

            <Row label="Bank Info" htmlFor="pay-bankinfo">
              <Select id="pay-bankinfo" value={pay.bankInfo} onChange={set('bankInfo')} className={box}>
                <option value="">Received in…</option>
                {options.banks.map((b) => <option key={b.code} value={b.code}>{b.label}</option>)}
              </Select>
            </Row>
            <Row label="Payment Type" htmlFor="pay-type">
              <Select id="pay-type" value={pay.payType} onChange={set('payType')} className={box}>
                {payTypesFor(vat).map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </Row>
            <Row label={refLabel} htmlFor="pay-chq">
              <Input id="pay-chq" value={pay.chequeNo} onChange={set('chequeNo')} maxLength={pay.payType === 'CHEQUE' ? 6 : 40} className={box}
                disabled={pay.payType === 'CASH'} inputMode={pay.payType === 'CHEQUE' ? 'numeric' : undefined} />
            </Row>

            <Row label="Payment Date" htmlFor="pay-date">
              <Input id="pay-date" type="date" value={pay.payDate} max={todayISO()} onChange={set('payDate')} className={box} />
            </Row>
            <Row label={`Payment Amount${usd ? ' ($)' : ''}`} htmlFor="pay-amount">
              <Input id="pay-amount" value={pay.amount} onChange={set('amount')} inputMode="decimal" className={box} />
            </Row>
            {!vat && (
              <Row label={`TDS Amount${usd ? ' ($)' : ''}`} htmlFor="pay-tds">
                <Input id="pay-tds" value={pay.tds} onChange={set('tds')} inputMode="decimal" className={box} />
              </Row>
            )}

            {pay.payType === 'CHEQUE' && (
              <Row label="Cheque Date" htmlFor="pay-chq-date">
                <Input id="pay-chq-date" type="date" value={pay.chequeDate} onChange={set('chequeDate')} className={box} />
              </Row>
            )}
            <Row label="Other Branch" htmlFor="pay-obranch">
              <Select id="pay-obranch" value={pay.otherBranch} onChange={set('otherBranch')} className={box}>
                <option value="">—</option>
                {options.branches.filter((b) => b.code !== inv.branch).map((b) => <option key={b.code} value={b.code}>{b.code} – {b.name}</option>)}
              </Select>
            </Row>
            <Row label="Pay Remarks" htmlFor="pay-remarks"><Input id="pay-remarks" value={pay.remarks} onChange={set('remarks')} maxLength={200} className={box} /></Row>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="mr-auto text-xs text-muted-foreground">
                {usd && inInr > 0 ? `= ${sym(inInr)} · ` : ''}Left to pay {sym(left)}
              </span>
              <Button type="submit" size="sm" disabled={Boolean(busy) || left <= 0}>
                {busy === 'insert' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Insert
              </Button>
              <Button type="button" size="sm" variant="outline" className="text-red-600" disabled={!canDelete || Boolean(busy)} onClick={() => setConfirmDelete(true)}
                title={chosen.length ? (canDelete ? 'Delete the ticked payments' : 'Only Admin can delete an approved payment') : 'Tick payments in the list first'}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </div>
          </div>
        </form>

        {/* Payments entered */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Payments ({payments.length})</h3>
            {canAccounts && (
              <Button size="sm" onClick={approve} disabled={!chosen.length || chosen.some((p) => p.status !== 'PENDING') || Boolean(busy)}
                title="Approve the ticked payments after checking their details">
                {busy === 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />} Approve ticked
              </Button>
            )}
          </div>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <THead>
                <tr>
                  <TH className={th}><span className="sr-only">Tick</span>*</TH>
                  <TH className={th}>Voc No</TH>
                  <TH className={th}>Voc Date</TH>
                  <TH className={th}>Invoice</TH>
                  <TH className={cn(th, num)}>Pay Amount</TH>
                  {!vat && <TH className={cn(th, num)}>TDS Amount</TH>}
                  <TH className={th}>Client Bank</TH>
                  <TH className={th}>A/c No</TH>
                  <TH className={th}>Branch</TH>
                  <TH className={th}>Type</TH>
                  <TH className={th}>Cheque / Ref No</TH>
                  <TH className={th}>Bank Info</TH>
                  <TH className={th}>Other Branch</TH>
                  <TH className={th}>Remarks</TH>
                  <TH className={th}>Status</TH>
                  <TH className={th}>Entered by</TH>
                </tr>
              </THead>
              <TBody>
                {payments.map((p) => (
                  <TR key={p._id} className={cn(ticked.has(p._id) && 'bg-primary/10 hover:bg-primary/10')}>
                    <TD className={td}>
                      <input type="checkbox" checked={ticked.has(p._id)} onChange={() => tick(p._id)} aria-label={`Tick payment ${p.vocNo}`}
                        className="h-4 w-4 accent-[hsl(var(--primary))]" />
                    </TD>
                    <TD className={cn(td, 'font-mono')}>{p.vocNo}</TD>
                    <TD className={td}>{fmtDate(p.payDate)}</TD>
                    <TD className={cn(td, 'font-mono')}>{inv.invAct}</TD>
                    <TD className={cn(td, num)}>
                      {fmtMoney(p.amount)}
                      {p.currency === 'USD' && <div className="text-[11px] text-muted-foreground">$ {fmtMoney(p.amountFc, 'USD')} @ {fmtEx(p.fxRate)}</div>}
                    </TD>
                    {!vat && <TD className={cn(td, num)}>{fmtMoney(p.tds)}</TD>}
                    <TD className={td}>{p.bankName || '—'}</TD>
                    <TD className={cn(td, 'font-mono')}>{p.accountNo || '—'}</TD>
                    <TD className={td}>{p.bankBranch || '—'}</TD>
                    <TD className={td}><Badge variant="muted">{typeLabel(p.payType, vat)}</Badge></TD>
                    <TD className={cn(td, 'font-mono')}>
                      {p.chequeNo || p.refNo || '—'}
                      {p.chequeDate && <span className="ml-1 text-muted-foreground">({fmtDate(p.chequeDate)})</span>}
                    </TD>
                    <TD className={td}>{options.banks.find((b) => b.code === p.bankInfo)?.label.split(' – ')[0] || p.bankInfo || '—'}</TD>
                    <TD className={td}>{p.otherBranch || '—'}</TD>
                    <TD className={cn(td, 'max-w-[10rem] truncate')} title={p.remarks}>{p.remarks}</TD>
                    <TD className={td}>
                      {p.status !== 'PENDING' ? (
                        <Badge variant="success" title={p.approvedAt ? new Date(p.approvedAt).toLocaleString('en-IN') : undefined}>
                          Approved{p.approvedBy?.name ? ` · ${p.approvedBy.name}` : ''}
                        </Badge>
                      ) : (
                        <Badge variant="warning">Waiting for check</Badge>
                      )}
                    </TD>
                    <TD className={td}>{p.createdBy?.name || ''}</TD>
                  </TR>
                ))}
                {!payments.length && (
                  <tr>
                    <td colSpan={16} className="py-6 text-center text-sm text-muted-foreground">No payment yet.</td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        busy={busy === 'delete'}
        title="Delete payments?"
        message={`${chosen.map((p) => p.vocNo).join(', ')} will be deleted. Their Voc Nos are not used again. This cannot be undone.`}
        onConfirm={remove}
      />
    </Dialog>
  );
}
