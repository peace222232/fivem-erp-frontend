import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import FormField from '@/components/master/FormField';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, todayISO, toInputDate } from '@/lib/booking';
import { fmtMoney, round2 } from '@/lib/invoice';

export const PAY_TYPES = [
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'NEFT/RTGS', label: 'NEFT / RTGS' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CASH', label: 'Cash' },
];
const typeLabel = (v) => PAY_TYPES.find((t) => t.value === v)?.label || v;

const emptyPayment = (balance) => ({
  payDate: todayISO(), payType: 'NEFT/RTGS', amount: balance > 0 ? String(balance) : '', tds: '', chequeNo: '', chequeDate: '', bankName: '', refNo: '', remarks: '',
});

const th = 'px-2.5';
const td = 'px-2.5 py-1.5 text-[13px]';
const num = 'text-right tabular-nums';

/** TransVision's payment popup: Credit Status / Credit Date, the payments received, and a new payment. */
export default function PaymentDialog({ inv, open, onClose, onChanged }) {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [credit, setCredit] = useState({ credit: 'NO CREDIT', creditDate: '' });
  const [pay, setPay] = useState(() => emptyPayment(0));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    if (!open) return;
    setCredit({ credit: inv.credit, creditDate: toInputDate(inv.creditDate) || '' });
    setPay(emptyPayment(inv.balanceAmount));
    setError('');
    // Reset only when the window opens or another invoice is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inv._id]);

  if (!open) return null;
  const set = (k) => (e) => setPay((p) => ({ ...p, [k]: e.target.value }));
  const creditChanged = credit.credit !== inv.credit || (credit.credit === 'CREDIT' && credit.creditDate !== (toInputDate(inv.creditDate) || ''));
  const after = round2(inv.balanceAmount - (Number(pay.amount) || 0) - (Number(pay.tds) || 0));
  const moneyIn = Number(pay.amount) > 0;

  const run = async (name, fn) => {
    setBusy(name);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy('');
    }
  };

  const saveCredit = () => run('credit', async () => {
    if (credit.credit === 'CREDIT' && !credit.creditDate) throw new Error('Enter the Credit Date (when payment is due)');
    const data = await http.put(`/export-invoices/${inv._id}/credit`, credit).then((r) => r.data);
    toast.success(data.message);
    onChanged(data);
  });

  const addPayment = (e) => {
    e.preventDefault();
    run('pay', async () => {
      const a = Number(pay.amount) || 0;
      const t = Number(pay.tds) || 0;
      if (a < 0 || t < 0 || Number.isNaN(Number(pay.amount || 0)) || Number.isNaN(Number(pay.tds || 0))) throw new Error('Amount and TDS must be numbers');
      if (a + t <= 0) throw new Error('Enter the Amount or the TDS');
      if (round2(a + t) > round2(inv.balanceAmount)) throw new Error(`Amount + TDS is more than the balance of ${fmtMoney(inv.balanceAmount)}`);
      const data = await http.post(`/export-invoices/${inv._id}/payments`, pay).then((r) => r.data);
      toast.success(data.message);
      setPay(emptyPayment(data.invoice.balanceAmount));
      onChanged(data);
    });
  };

  const removePayment = () => run('delete', async () => {
    const data = await http.delete(`/export-invoices/${inv._id}/payments/${toDelete._id}`).then((r) => r.data);
    toast.success(data.message);
    setToDelete(null);
    onChanged(data);
  });

  const stat = (label, value, strong) => (
    <div className="min-w-0">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cn('truncate text-sm tabular-nums', strong ? 'font-semibold text-foreground' : 'font-medium')}>{value}</div>
    </div>
  );

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      className="max-w-4xl"
      title={`Payment – Invoice ${inv.invAct}`}
      description={`BL ${inv.blNo} · ${inv.partyName}`}
      footer={<Button variant="outline" onClick={onClose} disabled={Boolean(busy)}>Close</Button>}
    >
      <div className="space-y-5">
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3 sm:grid-cols-4">
          {stat('Actual Total', fmtMoney(inv.actualTotal), true)}
          {stat('Payment Amount', fmtMoney(inv.paymentAmount))}
          {stat('TDS Amount', fmtMoney(inv.tdsAmount))}
          {stat('Balance Amount', inv.balanceAmount > 0 ? fmtMoney(inv.balanceAmount) : 'Fully paid', true)}
        </div>

        {/* Credit status */}
        <section className="space-y-2">
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="Credit Status" htmlFor="pay-credit" className="w-44">
              <Select id="pay-credit" value={credit.credit} onChange={(e) => setCredit((c) => ({ ...c, credit: e.target.value }))}>
                <option value="NO CREDIT">NO CREDIT</option>
                <option value="CREDIT">CREDIT</option>
              </Select>
            </FormField>
            {credit.credit === 'CREDIT' && (
              <FormField label="Credit Date (due)" htmlFor="pay-credit-date" className="w-44" required>
                <Input id="pay-credit-date" type="date" value={credit.creditDate} min={toInputDate(inv.invoiceDate)}
                  onChange={(e) => setCredit((c) => ({ ...c, creditDate: e.target.value }))} />
              </FormField>
            )}
            <Button variant="outline" onClick={saveCredit} disabled={!creditChanged || Boolean(busy)}>
              {busy === 'credit' && <Loader2 className="h-4 w-4 animate-spin" />} Save credit
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            CREDIT lets the BL become RFS / SOB before payment.
            {inv.credit === 'CREDIT' && inv.creditBy?.name ? ` Set by ${inv.creditBy.name}.` : ''}
          </p>
        </section>

        {/* Payments received */}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Payments received</h3>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <THead>
                <tr>
                  <TH className={th}>Voc No</TH>
                  <TH className={th}>Date</TH>
                  <TH className={th}>Type</TH>
                  <TH className={cn(th, num)}>Amount</TH>
                  <TH className={cn(th, num)}>TDS</TH>
                  <TH className={th}>Cheque / Ref No</TH>
                  <TH className={th}>Bank</TH>
                  <TH className={th}>Remarks</TH>
                  <TH className={th}>By</TH>
                  {isAdmin && <TH className={th} />}
                </tr>
              </THead>
              <TBody>
                {inv.payments.map((p) => (
                  <TR key={p._id}>
                    <TD className={cn(td, 'font-mono')}>{p.vocNo}</TD>
                    <TD className={td}>{fmtDate(p.payDate)}</TD>
                    <TD className={td}><Badge variant="muted">{typeLabel(p.payType)}</Badge></TD>
                    <TD className={cn(td, num)}>{fmtMoney(p.amount)}</TD>
                    <TD className={cn(td, num)}>{fmtMoney(p.tds)}</TD>
                    <TD className={cn(td, 'font-mono')}>
                      {p.payType === 'CHEQUE' && p.chequeNo ? `${p.chequeNo} (${fmtDate(p.chequeDate)})` : p.refNo || '—'}
                    </TD>
                    <TD className={td}>{p.bankName || '—'}</TD>
                    <TD className={cn(td, 'max-w-[10rem] truncate')} title={p.remarks}>{p.remarks}</TD>
                    <TD className={td}>{p.createdBy?.name || ''}</TD>
                    {isAdmin && (
                      <TD className={td}>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setToDelete(p)} aria-label={`Delete payment ${p.vocNo}`} title="Delete payment">
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        </Button>
                      </TD>
                    )}
                  </TR>
                ))}
                {!inv.payments.length && (
                  <tr>
                    <td colSpan={isAdmin ? 10 : 9} className="py-6 text-center text-sm text-muted-foreground">No payment yet.</td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
        </section>

        {/* New payment */}
        {inv.balanceAmount > 0 ? (
          <form onSubmit={addPayment} className="space-y-3 rounded-xl border p-3" noValidate>
            <h3 className="text-sm font-semibold">Add payment</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <FormField label="Payment Date" htmlFor="pay-date" required>
                <Input id="pay-date" type="date" value={pay.payDate} max={todayISO()} onChange={set('payDate')} />
              </FormField>
              <FormField label="Payment Type" htmlFor="pay-type" required>
                <Select id="pay-type" value={pay.payType} onChange={set('payType')}>
                  {PAY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </FormField>
              <FormField label="Amount (INR)" htmlFor="pay-amount">
                <Input id="pay-amount" value={pay.amount} onChange={set('amount')} inputMode="decimal" />
              </FormField>
              <FormField label="TDS (INR)" htmlFor="pay-tds">
                <Input id="pay-tds" value={pay.tds} onChange={set('tds')} inputMode="decimal" />
              </FormField>
              {moneyIn && pay.payType === 'CHEQUE' && (
                <>
                  <FormField label="Cheque No" htmlFor="pay-chq" required>
                    <Input id="pay-chq" value={pay.chequeNo} onChange={set('chequeNo')} inputMode="numeric" maxLength={6} />
                  </FormField>
                  <FormField label="Cheque Date" htmlFor="pay-chqd" required>
                    <Input id="pay-chqd" type="date" value={pay.chequeDate} onChange={set('chequeDate')} />
                  </FormField>
                  <FormField label="Client's Bank" htmlFor="pay-bank" required className="col-span-2">
                    <Input id="pay-bank" value={pay.bankName} onChange={set('bankName')} maxLength={80} />
                  </FormField>
                </>
              )}
              {moneyIn && (pay.payType === 'NEFT/RTGS' || pay.payType === 'UPI') && (
                <FormField label={pay.payType === 'UPI' ? 'UPI Reference No' : 'UTR / Reference No'} htmlFor="pay-ref" required className="col-span-2">
                  <Input id="pay-ref" value={pay.refNo} onChange={set('refNo')} maxLength={40} />
                </FormField>
              )}
              <FormField label="Remarks" htmlFor="pay-remarks" className="col-span-2">
                <Input id="pay-remarks" value={pay.remarks} onChange={set('remarks')} maxLength={200} />
              </FormField>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={Boolean(busy)}>
                {busy === 'pay' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Save payment
              </Button>
              <span className={cn('text-sm', after < 0 ? 'text-red-600' : 'text-muted-foreground')}>
                {after < 0 ? 'More than the balance' : after === 0 ? 'This pays the invoice in full.' : `Balance after this: ${fmtMoney(after)}`}
              </span>
            </div>
          </form>
        ) : (
          <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">This invoice is fully paid.</p>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        busy={busy === 'delete'}
        title="Delete payment?"
        message={toDelete ? `Payment ${toDelete.vocNo} of ${fmtMoney(toDelete.amount)} (TDS ${fmtMoney(toDelete.tds)}) will be deleted. Its Voc No is not used again. This cannot be undone.` : ''}
        onConfirm={removePayment}
      />
    </Dialog>
  );
}
