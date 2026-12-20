import { useCallback, useEffect, useState } from 'react';
import { FileDown, Printer, RefreshCw, Search, Wallet } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, todayISO } from '@/lib/booking';
import { fmtEx, fmtMoney } from '@/lib/invoice';
import { INCOME_KINDS, incomeCols, incomeExcel, incomePdf, monthStart } from '@/lib/reports';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';

const th = 'px-2.5 whitespace-nowrap';
const td = 'px-2.5 py-1.5 text-[13px] whitespace-nowrap';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300 dark:text-slate-600">—</span>;
const radio = 'h-4 w-4 accent-[hsl(var(--primary))]';

/** Reports → Income Summary: invoices of one kind in this branch, by bill date or by payment date. */
export default function IncomeSummary() {
  const toast = useToast();
  const { cur, isVat, name: branchName } = useBranch();
  const cols = incomeCols(isVat);
  const [kind, setKind] = useState('export');
  const [by, setBy] = useState('bill');
  const [from, setFrom] = useState(() => monthStart(todayISO()));
  const [to, setTo] = useState(() => todayISO());
  const [branch, setBranch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await http.get('/reports/income', { params: { kind, by, from: from || undefined, to: to || undefined, branch: branch || undefined } }).then((r) => r.data));
    } catch (err) {
      setData(null);
      setError(apiError(err, 'Could not load the income summary'));
    } finally {
      setLoading(false);
    }
  }, [kind, by, from, to, branch]);

  useEffect(() => {
    load();
  }, [load]);

  const filters = { kind, kindLabel: INCOME_KINDS.find((k) => k.value === kind).label, by, from, to, branch };
  const run = async (what, fn) => {
    setBusy(what);
    try {
      await fn();
    } catch (err) {
      toast.error(apiError(err, `Could not make the ${what}`));
    } finally {
      setBusy('');
    }
  };

  const openDetail = async (r) => {
    setDetail({ loading: true, row: r });
    try {
      const res = await http.get(`/reports/income/${kind}/${r._id}`).then((x) => x.data);
      setDetail({ row: r, ...res });
    } catch (err) {
      setDetail(null);
      toast.error(apiError(err, 'Could not open the invoice'));
    }
  };

  const rows = data?.rows || [];
  const cell = (c, r) => {
    const v = c[2](r);
    if (c[3]) return fmtMoney(v);
    if (c[0] === 'checker') return <Badge variant={v === 'Y' ? 'success' : 'warning'}>{v}</Badge>;
    if (c[0] === 'credit') return v === 'CREDIT' ? <Badge variant="info">CREDIT</Badge> : <span className="text-xs text-muted-foreground">{v}</span>;
    return v || dash;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Income"
        highlightedText="Summary"
        description={`Invoices made at ${branchName}, by bill date or by the date they were paid. Amounts in ${cur}.`}
      />

      <SectionCard title="Filters" icon={Search} contentClassName="space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-md border px-3 py-2" role="radiogroup" aria-label="Invoice kind">
            {INCOME_KINDS.map((k) => (
              <label key={k.value} className="flex cursor-pointer items-center gap-1.5 text-sm">
                <input type="radio" name="isKind" className={radio} checked={kind === k.value} onChange={() => setKind(k.value)} />
                {k.label}
              </label>
            ))}
          </div>
          <div className="flex gap-x-4 rounded-md border px-3 py-2" role="radiogroup" aria-label="Date to filter by">
            <label className="flex cursor-pointer items-center gap-1.5 text-sm">
              <input type="radio" name="isBy" className={radio} checked={by === 'bill'} onChange={() => setBy('bill')} /> Bill Date
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-sm">
              <input type="radio" name="isBy" className={radio} checked={by === 'pay'} onChange={() => setBy('pay')} /> Pay Date
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FormField label="Location" htmlFor="isLoc" className="w-36">
            <Input id="isLoc" value={branchName} readOnly className="bg-muted/40" />
          </FormField>
          <FormField label="Br Code" htmlFor="isBr" className="w-36">
            <Select id="isBr" value={branch} onChange={(e) => setBranch(e.target.value)}>
              <option value="">-ALL Br-</option>
              {(data?.branches || []).map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Select>
          </FormField>
          <FormField label="From Date" htmlFor="isFrom" className="w-40">
            <Input id="isFrom" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </FormField>
          <FormField label="To Date" htmlFor="isTo" className="w-40">
            <Input id="isTo" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button variant="outline" disabled={!data || !!busy} onClick={() => run('PDF', () => incomePdf(data, filters, isVat))}>
              <Printer className="h-4 w-4" /> Print
            </Button>
            <Button variant="outline" disabled={!data || !!busy} onClick={() => run('Excel file', () => incomeExcel(data, filters, isVat))}>
              <FileDown className="h-4 w-4" /> Excel Export
            </Button>
          </div>
        </div>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      </SectionCard>

      {data && (
        <SectionCard
          title={data.title}
          description={`${data.totals.invoices} invoice(s)${data.by === 'pay' ? ` · ${rows.length} payment(s) in the range` : ''} · click a row to see the invoice`}
          icon={Wallet}
          contentClassName="p-0 sm:p-0"
        >
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  {cols.map((c) => (
                    <TH key={c[0]} className={cn(th, c[3] && num)}>{c[1]}</TH>
                  ))}
                </tr>
              </THead>
              <TBody>
                {rows.map((r) => (
                  <TR key={r.key} className="cursor-pointer" onClick={() => openDetail(r)} title="Open the invoice">
                    {cols.map((c) => (
                      <TD key={c[0]} className={cn(td, c[3] && num, c[0] === 'partyName' && 'max-w-[16rem] truncate', (c[0] === 'invAct' || c[0] === 'blNo') && 'font-mono')}>
                        {cell(c, r)}
                      </TD>
                    ))}
                  </TR>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={cols.length} className="px-4 py-10 text-center text-sm text-muted-foreground">No invoices for these filters.</td>
                  </tr>
                )}
              </TBody>
              {rows.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 bg-muted/50 font-semibold">
                    {cols.map((c, i) => (
                      <td key={c[0]} className={cn(td, c[3] && num)}>
                        {i === 0 ? 'Total' : c[3] ? fmtMoney(data.totals[c[0]]) : ''}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </Table>
          </div>
        </SectionCard>
      )}

      <InvoiceDetail detail={detail} onClose={() => setDetail(null)} isVat={isVat} cur={cur} />
    </div>
  );
}

function Pair({ label, children }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{children || dash}</div>
    </div>
  );
}

/** The invoice behind a row: party, route, exchange rate, charges and payments. Read only. */
function InvoiceDetail({ detail, onClose, isVat, cur }) {
  const inv = detail?.invoice;
  const tax = isVat ? 'VAT' : 'GST';
  return (
    <Dialog open={!!detail} onClose={onClose} title={inv ? `${detail.title} ${inv.invAct}` : 'Invoice'} className="max-w-4xl">
      {!inv ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Pair label="Client Name">{inv.partyName}</Pair>
            <Pair label="Invoice">{`${inv.invAct} · ${fmtDate(inv.invoiceDate)}`}</Pair>
            <Pair label="BL No">{inv.blNo}</Pair>
            <Pair label="Ex. Rate">{inv.exRate ? `USD 1 = ${cur} ${fmtEx(inv.exRate)}` : ''}</Pair>
            <Pair label="POL">{inv.polName || inv.pol}</Pair>
            <Pair label="POD">{inv.podName || inv.pod}</Pair>
            <Pair label="FPOD">{inv.fpodName}</Pair>
            <Pair label="Vessel / Voyage">{[inv.vesselName, inv.voyage].filter(Boolean).join(' / ')}</Pair>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <THead>
                <tr>
                  {['Charge', 'Size', 'Curr', 'Qty', 'Rate', `Amount (${cur})`, `${tax} %`, tax, `Total (${cur})`].map((h, i) => (
                    <TH key={h} className={cn(th, i >= 3 && num)}>{h}</TH>
                  ))}
                </tr>
              </THead>
              <TBody>
                {(inv.lines || []).map((l, i) => (
                  <TR key={i}>
                    <TD className={td}>{l.description || l.code}</TD>
                    <TD className={td}>{[l.size, l.containerType].filter(Boolean).join(' ') || dash}</TD>
                    <TD className={td}>{l.currency === '$' ? 'USD' : cur}</TD>
                    <TD className={cn(td, num)}>{l.qty}</TD>
                    <TD className={cn(td, num)}>{fmtMoney(l.rate)}</TD>
                    <TD className={cn(td, num)}>{fmtMoney(l.amount)}</TD>
                    <TD className={cn(td, num)}>{l.gstPercent}</TD>
                    <TD className={cn(td, num)}>{fmtMoney(l.gstAmount)}</TD>
                    <TD className={cn(td, num)}>{fmtMoney(l.total)}</TD>
                  </TR>
                ))}
                {!inv.lines?.length && (
                  <tr>
                    <td colSpan={9} className="px-4 py-4 text-center text-sm text-muted-foreground">No charges.</td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Pair label={`Amount (${cur})`}>{fmtMoney(inv.amount)}</Pair>
            <Pair label={tax}>{fmtMoney(inv.gstAmount)}</Pair>
            <Pair label="Total">{fmtMoney(inv.actualTotal)}</Pair>
            <Pair label="Paid">{fmtMoney(inv.paymentAmount)}{!isVat && inv.tdsAmount ? ` + TDS ${fmtMoney(inv.tdsAmount)}` : ''}</Pair>
            <Pair label="Balance">{fmtMoney(inv.balanceAmount)}</Pair>
          </div>
          <div>
            <div className="mb-2 text-sm font-semibold">Payments</div>
            {inv.payments?.length ? (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <THead>
                    <tr>
                      {['Receipt No', 'Pay Date', 'Pay Type', 'Cheque / NEFT', 'Bank', 'Our Bank', 'Amount', ...(isVat ? [] : ['TDS']), 'Status'].map((h) => (
                        <TH key={h} className={cn(th, (h === 'Amount' || h === 'TDS') && num)}>{h}</TH>
                      ))}
                    </tr>
                  </THead>
                  <TBody>
                    {inv.payments.map((p) => (
                      <TR key={p._id}>
                        <TD className={cn(td, 'font-mono')}>{p.vocNo}</TD>
                        <TD className={td}>{fmtDate(p.payDate)}</TD>
                        <TD className={td}>{p.payType}</TD>
                        <TD className={td}>{p.chequeNo || dash}</TD>
                        <TD className={td}>{[p.bankName, p.bankBranch].filter(Boolean).join(', ') || dash}</TD>
                        <TD className={td}>{p.ourBank || dash}</TD>
                        <TD className={cn(td, num)}>{fmtMoney(p.amount)}</TD>
                        {!isVat && <TD className={cn(td, num)}>{fmtMoney(p.tds)}</TD>}
                        <TD className={td}>
                          <Badge variant={p.status === 'APPROVED' ? 'success' : 'warning'}>{p.status}</Badge>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No payments yet.</p>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
