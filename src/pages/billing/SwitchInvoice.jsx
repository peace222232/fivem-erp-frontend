import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FilePlus2, Loader2, ReceiptText, RefreshCw, Search } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { fmtEx, fmtMoney } from '@/lib/invoice';
import { BlTypeBadge, HoldBadge, SWITCH_BASE } from '@/lib/bl';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';
import ListPagination from '@/components/list/ListPagination';
import { CheckerBadge, InvoicePanel } from './ExportInvoice';
import { PartyChooser } from './ImportInvoice';

const API = '/switch-invoices';
const th = 'px-2.5';
const td = 'px-2.5 py-1.5 text-[13px]';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300">—</span>;
const money = (v) => (v == null ? dash : fmtMoney(v));

// [label, class, india-only]. Dubai has no TDS, and "GST" reads "VAT".
const COLS = [
  ['Switch BL No'], ['1st BL No'], ['From'], ['Shipper (BL)'], ['Party'], ['Issue Date'], ['Invoice No'], ['Invoice Date'],
  ['Amount', num], ['GST', num], ['Total Amount', num], ['Payment Amount', num], ['TDS Amount', num, true], ['Balance Amount', num],
  ['Checker'], ['Checked By'], ['Credit'], ['Credit Date'], ['Vessel / Voyage'], ['POL'], ['POD'], ['Booking No'], ['EX Rate', num],
  ['Remarks'], ['Actual Total', num],
];

/** Bill Process → Switch Invoice: one invoice per switch BL made in this branch. */
export default function SwitchInvoice() {
  const toast = useToast();
  const { cur, isVat, name: branchName } = useBranch();
  const cols = COLS.filter((c) => !(isVat && c[2])).map(([label, cls]) => [label === 'GST' && isVat ? 'VAT' : label, cls]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [invoiced, setInvoiced] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [clients, setClients] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticked, setTicked] = useState(new Set());
  const [making, setMaking] = useState(false);
  const [openId, setOpenId] = useState('');

  useEffect(() => {
    http.get(`${API}/clients`).then((r) => setClients(r.data.data)).catch((err) => setError(apiError(err)));
  }, []);

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await http.get(API, { params: { search: query || undefined, invoiced: invoiced || undefined, page, limit } }).then((r) => r.data));
    } catch (err) {
      setError(apiError(err, 'Could not load the switch BLs'));
    } finally {
      setLoading(false);
    }
  }, [query, invoiced, page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const make = async (ids) => {
    setMaking(true);
    try {
      const res = await http.post(API, { ids }).then((r) => r.data);
      if (res.notes?.length) toast.warning(res.message);
      else toast.success(res.message);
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
  const tick = (id) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const partySlot = useMemo(
    () => (inv, changed, locked) => (
      <PartyChooser inv={inv} consignees={clients} onChanged={changed} locked={locked} api={API}
        master="Client" bodyKey="client" onBl={inv.shipper} masterPath="/masters/clients" />
    ),
    [clients]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Switch"
        highlightedText="Invoice"
        description={`Make, check and print the invoice of each switch BL made at ${branchName}. The party comes from this branch's Client Master.`}
      />

      <SectionCard title="Find the switch BL" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <FormField label="Search" htmlFor="siSearch" className="lg:col-span-2">
            <Input id="siSearch" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Switch BL No, 1st BL No, Booking No, shipper, invoice no…" />
          </FormField>
          <FormField label="Invoice" htmlFor="siInvoiced">
            <Select id="siInvoiced" value={invoiced} onChange={(e) => { setInvoiced(e.target.value); setPage(1); }}>
              <option value="">All switch BLs</option>
              <option value="no">No invoice yet</option>
              <option value="yes">Invoiced</option>
            </Select>
          </FormField>
          <FormField label="Bill Date" htmlFor="siBill" hint="Invoices made now are dated today">
            <Input id="siBill" value={data ? fmtDate(data.billDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <div>
            <Button variant="outline" onClick={load} disabled={loading}>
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
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      </SectionCard>

      {data && (
        <SectionCard
          title="Switch BLs"
          description={`${data.total} switch BL(s) · the invoice is optional; once made, HOLD can be used and RFS / SOB need it paid or on CREDIT`}
          icon={ReceiptText}
          contentClassName="p-0 sm:p-0"
          action={
            <Button onClick={() => make([...ticked])} disabled={!ticked.size || making || !data.rate}>
              {making ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
              Make invoice{ticked.size > 1 ? `s (${ticked.size})` : ''}
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <Table>
              <THead>
                <tr>
                  <TH className={th}>
                    <input
                      type="checkbox"
                      aria-label="Tick every switch BL without an invoice"
                      checked={allTicked}
                      disabled={!free.length}
                      onChange={() => setTicked(allTicked ? new Set() : new Set(free.map((r) => r.bl._id)))}
                      className="h-4 w-4 accent-[hsl(var(--primary))]"
                    />
                  </TH>
                  <TH className={th}>Open</TH>
                  {cols.map(([label, cls]) => (
                    <TH key={label} className={cn(th, cls, 'whitespace-nowrap')}>{label}</TH>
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
                          <input type="checkbox" aria-label={`Tick switch BL ${r.bl.switchBlNo}`} checked={ticked.has(r.bl._id)} onChange={() => tick(r.bl._id)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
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
                      <TD className={cn(td, 'whitespace-nowrap')}>
                        <Link to={`${SWITCH_BASE}/${r.bl._id}`} className="font-mono text-link hover:underline">{r.bl.switchBlNo}</Link>{' '}
                        <BlTypeBadge type={r.bl.blType} className="ml-1" /> <HoldBadge hold={r.bl.holdStatus} />
                      </TD>
                      <TD className={cn(td, 'whitespace-nowrap font-mono')}>{r.firstBlNo}</TD>
                      <TD className={cn(td, 'whitespace-nowrap')}>{r.fromName}</TD>
                      <TD className={cn(td, 'max-w-[14rem] truncate')} title={r.shipper}>{r.shipper || dash}</TD>
                      <TD className={cn(td, 'max-w-[14rem] truncate')} title={inv?.partyName}>
                        {inv ? inv.partyName || <span className="text-amber-700 dark:text-amber-400">Not chosen</span> : dash}
                      </TD>
                      <TD className={cn(td, 'whitespace-nowrap')}>{r.bl.issueDate ? fmtDate(r.bl.issueDate) : dash}</TD>
                      <TD className={cn(td, 'whitespace-nowrap font-mono')}>{inv ? inv.invAct : dash}</TD>
                      <TD className={cn(td, 'whitespace-nowrap')}>{inv ? fmtDate(inv.invoiceDate) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.amount) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.gstAmount) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.totalAmount) : dash}</TD>
                      <TD className={cn(td, num)}>{inv ? money(inv.paymentAmount) : dash}</TD>
                      {!isVat && <TD className={cn(td, num)}>{inv ? money(inv.tdsAmount) : dash}</TD>}
                      <TD className={cn(td, num)}>{inv ? money(inv.balanceAmount) : dash}</TD>
                      <TD className={td}>{inv ? <CheckerBadge inv={inv} /> : dash}</TD>
                      <TD className={td}>{inv?.checkedBy?.name || ''}</TD>
                      <TD className={td}>{inv ? inv.credit : dash}</TD>
                      <TD className={td}>{inv?.creditDate ? fmtDate(inv.creditDate) : dash}</TD>
                      <TD className={cn(td, 'whitespace-nowrap')}>{r.vesselVoyage || dash}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.pol}</TD>
                      <TD className={cn(td, 'whitespace-nowrap')}>{r.pod || dash}</TD>
                      <TD className={cn(td, 'font-mono')}>{r.bookingNo}</TD>
                      <TD className={cn(td, num)}>{inv ? inv.exRate : dash}</TD>
                      <TD className={cn(td, 'max-w-[12rem] truncate')} title={inv?.remarks}>{inv?.remarks || ''}</TD>
                      <TD className={cn(td, num, 'font-semibold')}>{inv ? money(inv.actualTotal) : dash}</TD>
                    </TR>
                  );
                })}
                {!rows.length && (
                  <tr>
                    <td colSpan={cols.length + 2} className="py-10 text-center text-sm text-muted-foreground">
                      {query || invoiced ? 'No switch BL matches.' : 'No switch BL yet. Make one in Bill of Lading → Switch BL.'}
                    </td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
          <ListPagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            pageSize={data.limit}
            onPage={setPage}
            onPageSize={(n) => { setLimit(n); setPage(1); }}
            loading={loading}
            noun={data.total === 1 ? 'switch BL' : 'switch BLs'}
          />
        </SectionCard>
      )}

      {openId && (
        <InvoicePanel
          key={openId}
          id={openId}
          api={API}
          partyWord="Client"
          partySlot={partySlot}
          onChanged={load}
          onDeleted={() => {
            setOpenId('');
            load();
          }}
        />
      )}
    </div>
  );
}
