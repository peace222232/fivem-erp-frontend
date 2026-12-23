import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, BadgeCheck, Banknote, FilePlus2, FileText, IndianRupee, Loader2, Lock, Pencil, Printer, ReceiptText, RefreshCw, Search, Trash2,
} from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import SearchSelect from '@/components/ui/search-select';
import { useAuth, useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { INDIA_STATES } from '@/lib/indiaStates';
import { fmtEx, calcLine, fmtMoney } from '@/lib/invoice';
import { downloadInvoicePdf } from '@/lib/invoicePdf';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';
import PaymentDialog from './PaymentDialog';

const th = 'px-2.5';
const td = 'px-2.5 py-1.5 text-[13px]';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300">—</span>;
const money = (v) => (v == null ? dash : fmtMoney(v));
const keyOf = (charge, size, type) => `${charge}|${size || ''}|${type || ''}`;

export const CheckerBadge = ({ inv }) =>
  inv.checked ? (
    <Badge variant="success" title={inv.checkedAt ? `Approved ${new Date(inv.checkedAt).toLocaleString('en-IN')}` : undefined}>Y</Badge>
  ) : (
    <Badge variant="warning">N</Badge>
  );

/* ---------- the Edit window for one charge line ---------- */

function LineDialog({ row, inv, onClose, onSaved, api = '/export-invoices', partyWord }) {
  const toast = useToast();
  // Dubai and Bandar Abbas invoices (gstType VAT): one VAT % typed per line, amounts in AED / IRR, no SAC / CGST / SGST.
  const { cur, decimals, defaultTaxPercent, taxNoWord, regionWord, stateCode } = useBranch();
  const vat = inv?.gstType === 'VAT';
  const tax = vat ? 'VAT' : 'GST';
  const [f, setF] = useState(null);
  const [gstTyped, setGstTyped] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!row) return;
    const l = row.line;
    setF({
      currency: l?.currency || row.charge.currency,
      exRate: String(l?.exRate && l.currency === '$' ? l.exRate : inv.exRate || ''),
      qty: String(l?.qty ?? row.qty),
      rate: l ? String(l.rate) : '',
      gstPercent: String(l?.gstPercent ?? row.charge.gstPercent ?? 0),
      gstAmount: l?.gstManual ? String(l.gstAmount) : '',
    });
    setGstTyped(Boolean(l?.gstManual));
    setError('');
  }, [row, inv]);

  const preview = useMemo(() => {
    if (!f) return null;
    return calcLine(
      {
        currency: f.currency,
        exRate: Number(f.exRate) || 0,
        qty: Number(f.qty) || 0,
        rate: Number(f.rate) || 0,
        gstPercent: Number(f.gstPercent) || 0,
        gstAmount: Number(f.gstAmount) || 0,
        gstManual: gstTyped && f.gstAmount.trim() !== '',
      },
      inv.gstType,
      decimals
    );
  }, [f, gstTyped, inv.gstType, decimals]);

  if (!row || !f) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const igst = inv.gstType === 'IGST';
  const removing = Number(f.rate) === 0 || Number(f.qty) === 0;

  const save = async (e) => {
    e.preventDefault();
    for (const [k, label] of [['qty', 'Qty'], ['rate', 'Rate'], ['gstPercent', `${tax} %`]]) {
      if (f[k].trim() !== '' && !(Number(f[k]) >= 0)) return setError(`${label} must be a number`);
    }
    if (f.currency === '$' && Number(f.rate) > 0 && !(Number(f.exRate) > 0)) return setError('Enter the Currency rate/$');
    if (Number(f.gstPercent) > 40) return setError(`${tax} % cannot be above 40`);
    setBusy(true);
    setError('');
    try {
      const body = {
        charge: row.charge._id,
        size: row.size,
        containerType: row.containerType,
        currency: f.currency,
        exRate: f.currency === '$' ? f.exRate : '',
        qty: f.qty,
        rate: f.rate,
        gstPercent: f.gstPercent,
        gstAmount: gstTyped && f.gstAmount.trim() !== '' ? f.gstAmount : '',
      };
      const data = await http.put(`${api}/${inv._id}/lines`, body).then((r) => r.data);
      toast.success(removing ? `${row.charge.description} removed from the invoice` : `${row.charge.description} saved`);
      onSaved(data);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const ro = (label, value) => (
    <FormField label={label}>
      <Input value={value ?? ''} readOnly tabIndex={-1} className="bg-muted/40" />
    </FormField>
  );

  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      className="max-w-2xl"
      title={`${row.charge.code} – ${row.charge.description}`}
      description={`BL ${inv.blNo} · Bill No ${inv.invAct}${row.size ? ` · ${row.size} ${row.containerType}` : ''}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="line-form" disabled={busy} variant={removing && row.line ? 'destructive' : 'default'}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {removing ? (row.line ? 'Remove line' : 'Save') : 'Save'}
          </Button>
        </>
      }
    >
      <form id="line-form" onSubmit={save} className="space-y-3" noValidate>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {inv.checked && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">This invoice is approved. Saving a change puts the Checker back to N.</p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {vat ? (
            <>
              {ro(`${partyWord || 'Client'} ${taxNoWord}`, inv.partyGstin || '—')}
              {ro(regionWord, inv.partyState || '—')}
            </>
          ) : (
            <>
              {ro(`${partyWord || 'Shipper'} State Code`, inv.partyStateCode || '—')}
              {ro('Branch State Code', stateCode)}
            </>
          )}
          {ro('Units', row.charge.unit)}
          {ro('ct (master)', row.charge.currency)}
          <FormField label="ct New" htmlFor="ln-cur">
            <Select id="ln-cur" value={f.currency} onChange={set('currency')}>
              <option value="C">C – {cur}</option>
              <option value="$">$ – USD</option>
            </Select>
          </FormField>
          {f.currency === '$' ? (
            <FormField label="Currency rate/$" htmlFor="ln-fx" hint="From Exchange Rate">
              <Input id="ln-fx" value={f.exRate} onChange={set('exRate')} inputMode="decimal" />
            </FormField>
          ) : (
            ro('Currency rate/$', `1 (${cur})`)
          )}
          <FormField label="Qty" htmlFor="ln-qty" hint={row.charge.unit === 'CONT' ? 'Containers on the BL' : 'Once per BL'}>
            <Input id="ln-qty" value={f.qty} onChange={set('qty')} inputMode="decimal" />
          </FormField>
          <FormField label={`Rate (${f.currency === '$' ? 'USD' : cur})`} htmlFor="ln-rate" hint="0 removes the line">
            <Input id="ln-rate" value={f.rate} onChange={set('rate')} inputMode="decimal" autoFocus />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3 rounded-lg border p-3 sm:grid-cols-4">
          {ro(`Amount (${cur})`, fmtMoney(preview.amount))}
          <FormField label={`${tax} %`} htmlFor="ln-gst" hint={vat ? `Type ${defaultTaxPercent} or 0` : undefined}>
            <Input id="ln-gst" value={f.gstPercent} onChange={set('gstPercent')} inputMode="decimal" />
          </FormField>
          <FormField label={`${tax} Amount`} htmlFor="ln-gsta" hint={gstTyped ? 'Typed by hand' : 'Worked out; type to change'}>
            <Input
              id="ln-gsta"
              value={gstTyped ? f.gstAmount : preview.gstAmount.toFixed(decimals)}
              onChange={(e) => {
                setGstTyped(true);
                setF((x) => ({ ...x, gstAmount: e.target.value }));
              }}
              inputMode="decimal"
            />
          </FormField>
          {ro('Total Amount', fmtMoney(preview.total))}
          {vat ? null : igst ? (
            <>
              {ro('IGST %', preview.igstPercent)}
              {ro('IGST Amount', fmtMoney(preview.igstAmount))}
            </>
          ) : (
            <>
              {ro('CGST % / Amount', `${preview.cgstPercent} / ${fmtMoney(preview.cgstAmount)}`)}
              {ro('SGST % / Amount', `${preview.sgstPercent} / ${fmtMoney(preview.sgstAmount)}`)}
            </>
          )}
        </div>
        {gstTyped && (
          <button type="button" className="text-xs text-link underline" onClick={() => { setGstTyped(false); setF((x) => ({ ...x, gstAmount: '' })); }}>
            Work the {tax} Amount out again
          </button>
        )}
      </form>
    </Dialog>
  );
}

/* ---------- one invoice: charges, containers, approve, print ---------- */

/**
 * One invoice. The import invoice (pages/billing/ImportInvoice.jsx) uses it too: api = its server address,
 * partyWord = 'Consignee', partySlot(inv, changed) = the party chooser shown above the charges.
 */
export function InvoicePanel({ id, onChanged, onDeleted, api = '/export-invoices', partyWord, partySlot, onlyChargedFirst = false }) {
  const toast = useToast();
  const { isAdmin, canAccounts } = useAuth();
  const branch = useBranch();
  const { cur, stateCode } = branch;
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [editRow, setEditRow] = useState(null);
  const [onlyCharged, setOnlyCharged] = useState(onlyChargedFirst);
  const [busy, setBusy] = useState('');
  const [remarks, setRemarks] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await http.get(`${api}/${id}`).then((r) => r.data);
      setView(data);
      setRemarks(data.invoice.remarks || '');
    } catch (err) {
      setError(apiError(err, 'Could not load the invoice'));
    }
  }, [id, api]);

  useEffect(() => {
    setView(null);
    load();
  }, [load]);

  const changed = (data, msg) => {
    setView(data);
    setRemarks(data.invoice.remarks || '');
    if (msg) toast.success(msg);
    onChanged();
  };

  const act = async (name, fn) => {
    setBusy(name);
    try {
      await fn();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy('');
    }
  };

  const rows = useMemo(() => {
    if (!view) return [];
    const { invoice: inv, charges, groups } = view;
    const lineOf = new Map(inv.lines.map((l) => [keyOf(l.charge, l.size, l.containerType), l]));
    const out = [];
    const seen = new Set();
    for (const c of charges) {
      const slots = c.unit === 'CONT' ? groups.map((g) => [g.size, g.containerType, g.qty]) : [['', '', 1]];
      for (const [size, type, qty] of slots) {
        const k = keyOf(c._id, size, type);
        seen.add(k);
        out.push({ key: k, charge: c, size, containerType: type, qty, line: lineOf.get(k) || null });
      }
    }
    // Lines for a size/type no longer on the BL (until "Update from BL").
    for (const l of inv.lines) {
      const k = keyOf(l.charge, l.size, l.containerType);
      if (seen.has(k)) continue;
      const c = charges.find((x) => String(x._id) === String(l.charge)) || { _id: l.charge, code: l.code, description: l.description, unit: l.unit, currency: l.currency, gstPercent: l.gstPercent };
      out.push({ key: k, charge: c, size: l.size, containerType: l.containerType, qty: l.qty, line: l, stale: true });
    }
    return out;
  }, [view]);

  if (error) return <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{error}</p>;
  if (!view) {
    return (
      <div className="flex items-center gap-2 rounded-xl border p-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading invoice…
      </div>
    );
  }

  const inv = view.invoice;
  // Invoices made before payments existed have no payments list.
  const payments = inv.payments || [];
  const paidLock = payments.length > 0;
  const igst = inv.gstType === 'IGST';
  const vat = inv.gstType === 'VAT'; // Dubai, Bandar Abbas
  const homeState = INDIA_STATES.find((s) => s.code === stateCode)?.name; // Maharashtra in Mumbai, Gujarat in Mundra
  const PayIcon = cur === 'INR' ? IndianRupee : Banknote;
  const shown = onlyCharged ? rows.filter((r) => r.line) : rows;

  return (
    <SectionCard
      title={`Invoice ${inv.invAct}`}
      description={`BL ${inv.blNo} · ${inv.partyName} · ${fmtDate(inv.invoiceDate)}`}
      icon={ReceiptText}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {canAccounts && !inv.checked && (
            <Button
              onClick={() => act('approve', async () => {
                const data = await http.post(`${api}/${inv._id}/approve`).then((r) => r.data);
                changed(data, data.message);
              })}
              disabled={Boolean(busy) || !inv.lines.length}
              title={inv.lines.length ? 'Set Checker to Y' : 'Add a charge first'}
            >
              {busy === 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />} Approve
            </Button>
          )}
          {inv.checked && (
            <Button variant="outline" disabled={Boolean(busy)} onClick={() => setPayOpen(true)} title="Credit status and payments">
              <PayIcon className="h-4 w-4" /> Payment
              {payments.some((p) => p.status === 'PENDING') && (
                <Badge variant="warning" className="ml-1">{payments.filter((p) => p.status === 'PENDING').length} to check</Badge>
              )}
            </Button>
          )}
          <Button
            variant="outline"
            disabled={!inv.checked || Boolean(busy)}
            title={inv.checked ? 'Download the invoice PDF' : 'Accounts must approve it first (Checker Y)'}
            onClick={() => act('print', () => downloadInvoicePdf(inv._id, branch, api))}
          >
            {busy === 'print' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print
          </Button>
          <Button
            variant="outline"
            disabled={Boolean(busy) || paidLock}
            title={paidLock ? 'Locked: this invoice has payments' : 'Copy the party, route and containers from the BL again'}
            onClick={() => act('refresh', async () => {
              const data = await http.post(`${api}/${inv._id}/refresh`).then((r) => r.data);
              changed(data, data.message);
            })}
          >
            <RefreshCw className={cn('h-4 w-4', busy === 'refresh' && 'animate-spin')} /> Update from BL
          </Button>
          {isAdmin && (
            <Button variant="outline" disabled={Boolean(busy)} onClick={() => setConfirmDelete(true)} className="text-red-600">
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          )}
        </div>
      }
      contentClassName="space-y-4"
    >
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3 text-sm sm:grid-cols-4 xl:grid-cols-7">
        <Info label="Checker">
          <span className="flex items-center gap-2">
            <CheckerBadge inv={inv} /> {inv.checked ? inv.checkedBy?.name || '' : 'Not approved'}
          </span>
        </Info>
        <Info label={vat ? 'VAT' : 'GST'}>{vat ? `VAT (${cur})` : igst ? 'IGST (other state)' : `CGST + SGST${homeState ? ` (${homeState})` : ''}`}</Info>
        <Info label="EX Rate (USD)">{fmtEx(inv.exRate) || '—'}</Info>
        <Info label="Total Amount">{fmtMoney(inv.totalAmount)}</Info>
        <Info label="Actual Total">
          <span className="font-semibold">{fmtMoney(inv.actualTotal)}</span>
        </Info>
        <Info label="Balance">{inv.paymentAmount + inv.tdsAmount > 0 && inv.balanceAmount <= 0 ? 'Fully paid' : fmtMoney(inv.balanceAmount)}</Info>
        <Info label="Credit">
          {inv.credit === 'CREDIT' ? (
            <span className="flex items-center gap-2"><Badge variant="info">CREDIT</Badge> due {fmtDate(inv.creditDate)}</span>
          ) : (
            'NO CREDIT'
          )}
        </Info>
      </div>

      {partySlot?.(inv, changed, Boolean(busy) || paidLock)}

      {view.warnings.map((w) => (
        <p key={w} className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {w}
        </p>
      ))}
      {paidLock && (
        <p className="flex items-start gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" /> This invoice has payments, so its charges are locked. Admin can delete the payments to change them.
        </p>
      )}
      {!inv.checked && (
        <p className="text-xs text-muted-foreground">Nobody can print or download this invoice until Accounts or Admin approves it (Checker Y).</p>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <FormField label="Remarks" htmlFor="inv-remarks" className="min-w-[16rem] flex-1">
          <Input id="inv-remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} />
        </FormField>
        <Button
          variant="outline"
          disabled={remarks === (inv.remarks || '') || Boolean(busy)}
          onClick={() => act('remarks', async () => {
            const data = await http.put(`${api}/${inv._id}`, { remarks }).then((r) => r.data);
            changed(data, 'Remarks saved');
          })}
        >
          Save remarks
        </Button>
        <label className="ml-auto flex items-center gap-2 text-sm">
          <input type="checkbox" checked={onlyCharged} onChange={(e) => setOnlyCharged(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
          Only lines with a rate
        </label>
      </div>

      <div className="grid gap-4 2xl:grid-cols-[1fr_auto]">
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <THead>
              <tr>
                <TH className={th}>Edit</TH>
                <TH className={th}>Code</TH>
                <TH className={th}>Description</TH>
                <TH className={th}>Units</TH>
                <TH className={th}>ct</TH>
                <TH className={th}>Size</TH>
                <TH className={th}>Type</TH>
                <TH className={cn(th, num)}>Qty</TH>
                <TH className={cn(th, num)}>Rate</TH>
                <TH className={cn(th, num)}>Amount</TH>
                {!vat && <TH className={th}>SAC</TH>}
                <TH className={cn(th, num)}>{vat ? 'VAT' : 'GST'} %</TH>
                <TH className={cn(th, num)}>{vat ? 'VAT' : 'GST'} Amt</TH>
                {vat ? null : igst ? (
                  <>
                    <TH className={cn(th, num)}>IGST %</TH>
                    <TH className={cn(th, num)}>IGST Amt</TH>
                  </>
                ) : (
                  <>
                    <TH className={cn(th, num)}>CGST %</TH>
                    <TH className={cn(th, num)}>CGST Amt</TH>
                    <TH className={cn(th, num)}>SGST %</TH>
                    <TH className={cn(th, num)}>SGST Amt</TH>
                  </>
                )}
                <TH className={cn(th, num)}>Total</TH>
              </tr>
            </THead>
            <TBody>
              {shown.map((r) => {
                const l = r.line;
                return (
                  <TR key={r.key} className={cn(!l && 'text-muted-foreground', r.stale && 'bg-amber-500/10')}>
                    <TD className={td}>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditRow(r)} disabled={paidLock} title={paidLock ? 'Locked: this invoice has payments' : 'Edit'} aria-label={`Edit ${r.charge.description}`}>
                        <Pencil className="h-3.5 w-3.5 text-link" />
                      </Button>
                    </TD>
                    <TD className={cn(td, 'font-mono')}>{r.charge.code}</TD>
                    <TD className={cn(td, l && 'font-medium text-foreground')}>{r.charge.description}</TD>
                    <TD className={td}>{r.charge.unit}</TD>
                    <TD className={cn(td, 'font-mono')}>{l?.currency || r.charge.currency}</TD>
                    <TD className={td}>{r.size || ''}</TD>
                    <TD className={td}>{r.containerType || ''}</TD>
                    <TD className={cn(td, num)}>{l ? l.qty : r.qty}</TD>
                    <TD className={cn(td, num)}>{l ? fmtMoney(l.rate) : '0'}</TD>
                    <TD className={cn(td, num)}>{l ? fmtMoney(l.amount) : '0'}</TD>
                    {!vat && <TD className={cn(td, 'font-mono')}>{l?.sacCode || r.charge.sacCode || ''}</TD>}
                    <TD className={cn(td, num)}>{l ? l.gstPercent : r.charge.gstPercent}</TD>
                    <TD className={cn(td, num)}>{l ? fmtMoney(l.gstAmount) : '0'}</TD>
                    {vat ? null : igst ? (
                      <>
                        <TD className={cn(td, num)}>{l ? l.igstPercent : 0}</TD>
                        <TD className={cn(td, num)}>{l ? fmtMoney(l.igstAmount) : '0'}</TD>
                      </>
                    ) : (
                      <>
                        <TD className={cn(td, num)}>{l ? l.cgstPercent : 0}</TD>
                        <TD className={cn(td, num)}>{l ? fmtMoney(l.cgstAmount) : '0'}</TD>
                        <TD className={cn(td, num)}>{l ? l.sgstPercent : 0}</TD>
                        <TD className={cn(td, num)}>{l ? fmtMoney(l.sgstAmount) : '0'}</TD>
                      </>
                    )}
                    <TD className={cn(td, num, l && 'font-semibold text-foreground')}>{l ? fmtMoney(l.total) : '0'}</TD>
                  </TR>
                );
              })}
              <TR className="bg-muted/40 font-semibold">
                <TD className={td} colSpan={9}>Total ({inv.lines.length} line{inv.lines.length === 1 ? '' : 's'})</TD>
                <TD className={cn(td, num)}>{fmtMoney(inv.amount)}</TD>
                {!vat && <TD className={td} />}
                <TD className={td} />
                <TD className={cn(td, num)}>{fmtMoney(inv.gstAmount)}</TD>
                {vat ? null : igst ? (
                  <>
                    <TD className={td} />
                    <TD className={cn(td, num)}>{fmtMoney(inv.igstAmount)}</TD>
                  </>
                ) : (
                  <>
                    <TD className={td} />
                    <TD className={cn(td, num)}>{fmtMoney(inv.cgstAmount)}</TD>
                    <TD className={td} />
                    <TD className={cn(td, num)}>{fmtMoney(inv.sgstAmount)}</TD>
                  </>
                )}
                <TD className={cn(td, num)}>{fmtMoney(inv.totalAmount)}</TD>
              </TR>
            </TBody>
          </Table>
        </div>

        <div className="h-fit max-w-md overflow-hidden rounded-xl border 2xl:w-72">
          <Table>
            <THead>
              <tr>
                <TH className={th}>Container</TH>
                <TH className={cn(th, num)}>Qty</TH>
                <TH className={th}>Size</TH>
                <TH className={th}>Type</TH>
              </tr>
            </THead>
            <TBody>
              {inv.containers.map((c) => (
                <TR key={c.containerNo}>
                  <TD className={cn(td, 'font-mono')}>{c.containerNo}</TD>
                  <TD className={cn(td, num)}>1</TD>
                  <TD className={td}>{c.size}</TD>
                  <TD className={td}>{c.containerType}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </div>

      <LineDialog
        api={api}
        partyWord={partyWord}
        row={editRow}
        inv={inv}
        onClose={() => setEditRow(null)}
        onSaved={(data) => {
          setEditRow(null);
          changed(data);
        }}
      />

      <PaymentDialog api={api} inv={inv} open={payOpen} onClose={() => setPayOpen(false)} onChanged={(data) => changed(data)} />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        busy={busy === 'delete'}
        title="Delete invoice?"
        message={`Invoice ${inv.invAct} for BL ${inv.blNo} will be deleted. Its number is not used again. This cannot be undone.`}
        onConfirm={() => act('delete', async () => {
          const data = await http.delete(`${api}/${inv._id}`).then((r) => r.data);
          toast.success(data.message);
          setConfirmDelete(false);
          onDeleted();
        })}
      />
    </SectionCard>
  );
}

export const Info = ({ label, children }) => (
  <div className="min-w-0">
    <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
    <div className="truncate text-sm font-medium text-foreground">{children}</div>
  </div>
);

/* ---------- the page ---------- */

// [label, class, india-only]. Dubai has no TDS, CGST, SGST or IGST columns, and "GST" reads "VAT".
const COLS = [
  ['BL No'], ['Party Code'], ['Party Name'], ['Issue Date'], ['Invoice No', num], ['Invoice Date'], ['Amount', num], ['GST', num],
  ['Total Amount', num], ['Payment Amount', num], ['br'], ['Booking No'], ['TDS Amount', num, true], ['Balance Amount', num], ['Remarks'],
  ['POL'], ['POD'], ['EX Rate', num], ['Checker'], ['Checked By'], ['CGST', num, true], ['SGST', num, true], ['IGST', num, true], ['BLact'], ['INVact'],
  ['Credit'], ['Credit Date'], ['Actual Total', num],
];

export default function ExportInvoice() {
  const toast = useToast();
  const { cur, isVat } = useBranch();
  const cols = COLS.filter((c) => !(isVat && c[2])).map(([label, cls]) => [label === 'GST' && isVat ? 'VAT' : label, cls]);
  const [voyages, setVoyages] = useState([]);
  const [choice, setChoice] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticked, setTicked] = useState(new Set());
  const [making, setMaking] = useState(false);
  const [openId, setOpenId] = useState('');

  useEffect(() => {
    http.get('/export-invoices/voyages').then((r) => setVoyages(r.data.data)).catch((err) => setError(apiError(err)));
  }, []);

  const options = useMemo(
    () => voyages.map((v) => ({ value: `${v.vessel}|${v.voyage}`, label: `${v.vesselName} – ${v.voyage}` })),
    [voyages]
  );

  const load = useCallback(async () => {
    if (!choice) return;
    const [vessel, voyage] = choice.split('|');
    setLoading(true);
    setError('');
    try {
      setData(await http.get('/export-invoices', { params: { vessel, voyage } }).then((r) => r.data));
    } catch (err) {
      setError(apiError(err, 'Could not load the BLs'));
    } finally {
      setLoading(false);
    }
  }, [choice]);

  useEffect(() => {
    setData(null);
    setTicked(new Set());
    setOpenId('');
    load();
  }, [load]);

  const make = async (blIds) => {
    setMaking(true);
    try {
      const res = await http.post('/export-invoices', { blIds }).then((r) => r.data);
      toast.success(res.message);
      setTicked(new Set());
      await load();
      if (res.made.length === 1) setOpenId(res.made[0]._id);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setMaking(false);
    }
  };

  const rows = data?.rows || [];
  const free = rows.filter((r) => !r.invoices.length);
  const allTicked = free.length > 0 && free.every((r) => ticked.has(r.bl._id));
  const tick = (id) => setTicked((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Export" highlightedText="Invoice" description="Make, check and print the invoice of each BL on a voyage." />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <FormField label="Vessel – Voyage" htmlFor="eiVoyage" className="lg:col-span-2">
            <SearchSelect id="eiVoyage" value={choice} onChange={setChoice} options={options} placeholder="Type a vessel…" emptyText="No voyage has a BL yet" />
          </FormField>
          <FormField label="Bill Date" htmlFor="eiBill" hint="Invoices made now are dated today">
            <Input id="eiBill" value={data ? fmtDate(data.billDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <FormField label="Sailing Date" htmlFor="eiSail" hint={data?.sailDateFrom ? `From ${data.sailDateFrom}` : data ? 'Not sailed yet' : ''}>
            <Input id="eiSail" value={data?.sailDate ? fmtDate(data.sailDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <div>
            <Button variant="outline" onClick={load} disabled={!choice || loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Refresh
            </Button>
          </div>
        </div>
        {data && (
          <p className="text-sm">
            {data.rate ? (
              <>
                USD → {cur} <b>{fmtEx(data.rate.usdInr)}</b> (rate of {fmtDate(data.rate.date)}){' '}
                {data.rate.isToday ? <Badge variant="success">Updated today</Badge> : <Badge variant="warning">Not updated today</Badge>}
              </>
            ) : (
              <span className="text-red-600">No USD → {cur} rate yet. Accounts must enter it in Masters → Exchange Rate before invoices can be made.</span>
            )}
          </p>
        )}
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </SectionCard>

      {!choice ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          <FileText className="mx-auto mb-2 h-6 w-6" /> Choose a vessel and voyage to see its BLs and invoices.
        </div>
      ) : (
        data && (
          <SectionCard
            title={`BLs on ${data.vessel} – ${data.voyage}`}
            description={`${rows.length} BL(s) · ${rows.length - free.length} invoiced`}
            icon={ReceiptText}
            contentClassName="p-0 sm:p-0"
            action={
              <Button onClick={() => make([...ticked])} disabled={!ticked.size || making || !data.rate}>
                {making ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
                Make invoice{ticked.size > 1 ? `s (${ticked.size})` : ''}
              </Button>
            }
          >
            <Table>
              <THead>
                <tr>
                  <TH className={th}>
                    <input
                      type="checkbox"
                      aria-label="Tick every BL without an invoice"
                      checked={allTicked}
                      disabled={!free.length}
                      onChange={() => setTicked(allTicked ? new Set() : new Set(free.map((r) => r.bl._id)))}
                      className="h-4 w-4 accent-[hsl(var(--primary))]"
                    />
                  </TH>
                  <TH className={th}>Open</TH>
                  {cols.map(([label, cls]) => (
                    <TH key={label} className={cn(th, cls)}>{label}</TH>
                  ))}
                </tr>
              </THead>
              <TBody>
                {rows.map((r) => {
                  const inv = r.invoices[0];
                  const open = inv && openId === inv._id;
                  return (
                    <TR key={r.bl._id} className={cn(open && 'bg-primary/10 hover:bg-primary/10')}>
                      <TD className={td}>
                        {!inv && (
                          <input type="checkbox" aria-label={`Tick BL ${r.bl.blNo}`} checked={ticked.has(r.bl._id)} onChange={() => tick(r.bl._id)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                        )}
                      </TD>
                      <TD className={td}>
                        {inv ? (
                          <Button variant={open ? 'default' : 'outline'} size="sm" className="h-7" onClick={() => setOpenId(open ? '' : inv._id)}>
                            {open ? 'Close' : 'Open'}
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" className="h-7" disabled={making || !data.rate} onClick={() => make([r.bl._id])}>
                            Make
                          </Button>
                        )}
                      </TD>
                      <TD className={cn(td, 'font-mono')}>{r.bl.blNo}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.partyCode}</TD>
                      <TD className={cn(td, 'max-w-[14rem] truncate')} title={r.partyName}>{r.partyName}</TD>
                      <TD className={td}>{r.bl.issueDate ? fmtDate(r.bl.issueDate) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? inv.invoiceNo : dash}</TD>
                      <TD className={td}>{inv ? fmtDate(inv.invoiceDate) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.amount) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.gstAmount) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.totalAmount) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.paymentAmount) : dash}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.branch}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.bookingNo}</TD>
                      {!isVat && <TD className={cn(td, num)}>{inv ? money(inv.tdsAmount) : dash}</TD>}
                      <TD className={cn(td, num)}>{inv ? money(inv.balanceAmount) : dash}</TD>
                      <TD className={cn(td, 'max-w-[12rem] truncate')} title={inv?.remarks}>{inv?.remarks || ''}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.pol}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.pod}</TD>
                      <TD className={cn(td, num)}>{inv ? inv.exRate : dash}</TD>
                      <TD className={td}>{inv ? <CheckerBadge inv={inv} /> : dash}</TD>
                      <TD className={td}>{inv?.checkedBy?.name || ''}</TD>
                      {!isVat && (
                        <>
                          <TD className={cn(td, num)}>{inv ? money(inv.cgstAmount) : dash}</TD>
                          <TD className={cn(td, num)}>{inv ? money(inv.sgstAmount) : dash}</TD>
                          <TD className={cn(td, num)}>{inv ? money(inv.igstAmount) : dash}</TD>
                        </>
                      )}
                      <TD className={cn(td, 'font-mono')}>{r.bl.blAct}</TD>
                      <TD className={cn(td, 'font-mono')}>{inv ? inv.invAct : dash}</TD>
                      <TD className={td}>{inv ? inv.credit : dash}</TD>
                      <TD className={td}>{inv?.creditDate ? fmtDate(inv.creditDate) : dash}</TD>
                      <TD className={cn(td, num, 'font-semibold')}>{inv ? money(inv.actualTotal) : dash}</TD>
                    </TR>
                  );
                })}
                {!rows.length && (
                  <tr>
                    <td colSpan={cols.length + 2} className="py-10 text-center text-sm text-muted-foreground">No BL has containers on this voyage yet.</td>
                  </tr>
                )}
              </TBody>
            </Table>
          </SectionCard>
        )
      )}

      {openId && <InvoicePanel key={openId} id={openId} onChanged={load} onDeleted={() => { setOpenId(''); load(); }} />}
    </div>
  );
}
