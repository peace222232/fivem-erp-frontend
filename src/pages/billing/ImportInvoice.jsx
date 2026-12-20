import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FilePlus2, FileText, Loader2, ReceiptText, RefreshCw, Search, UserCheck } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import SearchSelect from '@/components/ui/search-select';
import { useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate } from '@/lib/booking';
import { fmtEx, fmtMoney } from '@/lib/invoice';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import FormField from '@/components/master/FormField';
import { CheckerBadge, InvoicePanel } from './ExportInvoice';

const API = '/import-invoices';
const th = 'px-2.5';
const td = 'px-2.5 py-1.5 text-[13px]';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300">—</span>;
const money = (v) => (v == null ? dash : fmtMoney(v));

/**
 * The party chooser (this branch's Consignee Master), shown inside the invoice. Also used on Import Detention, and
 * on Switch Invoice with the Client Master (master = 'Client', bodyKey = 'client', onBl = the switch BL's shipper).
 */
export function PartyChooser({
  inv, consignees, onChanged, locked, api = API, master = 'Consignee', bodyKey = 'consignee', onBl = inv.consignee, masterPath = '/masters/consignees',
}) {
  const toast = useToast();
  const { isVat, taxNoWord } = useBranch();
  const [pick, setPick] = useState(inv.party || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => setPick(inv.party || ''), [inv.party]);

  const save = async () => {
    setBusy(true);
    try {
      const data = await http.put(`${api}/${inv._id}/party`, { [bodyKey]: pick }).then((r) => r.data);
      onChanged(data, data.message);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,2fr)_auto_minmax(0,3fr)]">
        <FormField label={`Party (${master} Master)`} htmlFor="iiParty" hint={`On the BL: ${String(onBl || '').split('\n')[0] || '—'}`}>
          <SearchSelect id="iiParty" value={pick} onChange={setPick} options={consignees} placeholder={`Type a ${master.toLowerCase()}…`} emptyText={`No ${master.toLowerCase()} with this name`} disabled={locked} />
        </FormField>
        <Button variant="outline" onClick={save} disabled={locked || busy || !pick || pick === inv.party} title={locked ? 'Locked: this invoice has payments' : `Use this ${master.toLowerCase()} as the party`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />} Set party
        </Button>
        <div className="min-w-0 text-sm">
          {inv.party ? (
            <>
              <div className="truncate font-medium">{inv.partyCode} · {inv.partyName}</div>
              <div className="truncate text-xs text-muted-foreground">
                {isVat ? `${taxNoWord} ${inv.partyGstin || '—'} · ${inv.partyState || '—'}` : `GSTIN ${inv.partyGstin || '—'} · ${inv.partyState || '—'} (${inv.partyStateCode || '—'})`}
              </div>
            </>
          ) : (
            <span className="text-amber-700">No party yet.</span>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Not in the list? Add it in <Link to={masterPath} className="text-link underline">Masters → {master} Master</Link> first, then come back.
      </p>
    </div>
  );
}

// [label, class, india-only]. Dubai has no CGST / SGST / IGST / TDS, and "GST" reads "VAT".
const COLS = [
  ['BL No'], ['From'], ['Consignee (BL)'], ['Party'], ['Issue Date'], ['Invoice No'], ['Invoice Date'], ['Amount', num], ['GST', num],
  ['Total Amount', num], ['Payment Amount', num], ['TDS Amount', num, true], ['Balance Amount', num], ['Checker'], ['Checked By'],
  ['Credit'], ['Credit Date'], ['POL'], ['POD'], ['Booking No'], ['EX Rate', num], ['Remarks'], ['Actual Total', num],
];

/** Bill Process → Import Invoice: invoices for other branches' BLs arriving here, one per BL. */
export default function ImportInvoice() {
  const toast = useToast();
  const { cur, isVat, name: branchName } = useBranch();
  const cols = COLS.filter((c) => !(isVat && c[2])).map(([label, cls]) => [label === 'GST' && isVat ? 'VAT' : label, cls]);
  const [params, setParams] = useSearchParams();
  const vessel = params.get('vessel') || '';
  const [vessels, setVessels] = useState([]);
  const [consignees, setConsignees] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticked, setTicked] = useState(new Set());
  const [making, setMaking] = useState(false);
  const [openId, setOpenId] = useState('');

  useEffect(() => {
    http.get('/import/bl/options').then((r) => setVessels(r.data.vessels)).catch((err) => setError(apiError(err)));
    http.get(`${API}/consignees`).then((r) => setConsignees(r.data.data)).catch((err) => setError(apiError(err)));
  }, []);

  const load = useCallback(async () => {
    if (!vessel) return;
    setLoading(true);
    setError('');
    try {
      setData(await http.get(API, { params: { vessel } }).then((r) => r.data));
    } catch (err) {
      setError(apiError(err, 'Could not load the BLs'));
    } finally {
      setLoading(false);
    }
  }, [vessel]);

  useEffect(() => {
    setData(null);
    setTicked(new Set());
    setOpenId('');
    load();
  }, [load]);

  const make = async (refs) => {
    setMaking(true);
    try {
      const res = await http.post(API, { bls: refs }).then((r) => r.data);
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
  const allTicked = free.length > 0 && free.every((r) => ticked.has(r.bl.ref));
  const tick = (ref) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(ref)) n.delete(ref);
      else n.add(ref);
      return n;
    });

  const partySlot = useMemo(
    () => (inv, changed, locked) => <PartyChooser inv={inv} consignees={consignees} onChanged={changed} locked={locked} />,
    [consignees]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import"
        highlightedText="Invoice"
        description={`Make, check and print the invoice of each BL arriving at ${branchName}. The party comes from this branch's Consignee Master.`}
      />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <FormField label="Vessel – Voyage" htmlFor="iiVessel" className="lg:col-span-2">
            <SearchSelect id="iiVessel" value={vessel} onChange={(v) => setParams(v ? { vessel: v } : {}, { replace: true })} options={vessels}
              placeholder="Type a vessel…" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="Bill Date" htmlFor="iiBill" hint="Invoices made now are dated today">
            <Input id="iiBill" value={data ? fmtDate(data.billDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <FormField label="Arrival Date" htmlFor="iiArr" hint={data && !data.arrivalDate ? 'Not arrived yet (Import → Vessel Arrived)' : ''}>
            <Input id="iiArr" value={data?.arrivalDate ? fmtDate(data.arrivalDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <div>
            <Button variant="outline" onClick={load} disabled={!vessel || loading}>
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

      {!vessel ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          <FileText className="mx-auto mb-2 h-6 w-6" /> Choose a vessel and voyage to see its import BLs and invoices.
        </div>
      ) : (
        data && (
          <SectionCard
            title={`BLs on ${data.vessel || 'this vessel'}`}
            description={`From ${data.fromBranch.name} · ${rows.length} BL(s) · ${rows.length - free.length} invoiced`}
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
                        aria-label="Tick every BL without an invoice"
                        checked={allTicked}
                        disabled={!free.length}
                        onChange={() => setTicked(allTicked ? new Set() : new Set(free.map((r) => r.bl.ref)))}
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
                      <TR key={r.bl.ref} className={cn(open && 'bg-primary/10 hover:bg-primary/10')}>
                        <TD className={td}>
                          {!inv && (
                            <input type="checkbox" aria-label={`Tick BL ${r.bl.blNo}`} checked={ticked.has(r.bl.ref)} onChange={() => tick(r.bl.ref)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                          )}
                        </TD>
                        <TD className={td}>
                          {inv ? (
                            <Button variant={open ? 'default' : 'outline'} size="sm" className="h-7" onClick={() => setOpenId(open ? '' : inv._id)}>
                              {open ? 'Close' : 'Open'}
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" className="h-7" disabled={making || !data.rate} onClick={() => make([r.bl.ref])}>
                              Make
                            </Button>
                          )}
                        </TD>
                        <TD className={cn(td, 'whitespace-nowrap font-mono')}>{r.bl.blNo}</TD>
                        <TD className={cn(td, 'whitespace-nowrap')}>{r.fromBranch.name}</TD>
                        <TD className={cn(td, 'max-w-[14rem] truncate')} title={r.consignee}>{r.consignee || dash}</TD>
                        <TD className={cn(td, 'max-w-[14rem] truncate')} title={inv?.partyName}>
                          {inv ? inv.partyName || <span className="text-amber-700">Not chosen</span> : dash}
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
                        <TD className={cn(td, 'font-mono')}>{r.pol}</TD>
                        <TD className={cn(td, 'font-mono')}>{r.pod}</TD>
                        <TD className={cn(td, 'font-mono')}>{r.bookingNo}</TD>
                        <TD className={cn(td, num)}>{inv ? inv.exRate : dash}</TD>
                        <TD className={cn(td, 'max-w-[12rem] truncate')} title={inv?.remarks}>{inv?.remarks || ''}</TD>
                        <TD className={cn(td, num, 'font-semibold')}>{inv ? money(inv.actualTotal) : dash}</TD>
                      </TR>
                    );
                  })}
                  {!rows.length && (
                    <tr>
                      <td colSpan={cols.length + 2} className="py-10 text-center text-sm text-muted-foreground">No import BL on this vessel.</td>
                    </tr>
                  )}
                </TBody>
              </Table>
            </div>
          </SectionCard>
        )
      )}

      {openId && (
        <InvoicePanel
          key={openId}
          id={openId}
          api={API}
          partyWord="Consignee"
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
