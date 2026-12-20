import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, FilePlus2, FileText, Loader2, RefreshCw, Save, Search, Timer } from 'lucide-react';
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
import { PartyChooser } from './ImportInvoice';

const API = '/import-detentions';
const th = 'px-2.5 whitespace-nowrap';
const td = 'px-2.5 py-1.5 text-[13px]';
const num = 'text-right tabular-nums';
const dash = <span className="text-slate-300">—</span>;
const SIZES = ['20', '40'];

/** Inside the detention invoice: the party, the USD rate per day per size, and each container's days. */
function DetentionSlot({ inv, consignees, changed, locked }) {
  const toast = useToast();
  const [rates, setRates] = useState({});
  const [busy, setBusy] = useState('');

  useEffect(() => {
    setRates(Object.fromEntries(SIZES.map((s) => [s, String(inv.rates?.find((r) => r.size === s)?.rate ?? '')])));
  }, [inv.rates]);

  const sizes = SIZES.filter((s) => inv.items.some((i) => i.size === s));
  const saved = (s) => String(inv.rates?.find((r) => r.size === s)?.rate ?? '');
  const dirty = sizes.some((s) => (rates[s] ?? '') !== saved(s));

  const run = async (what, fn) => {
    setBusy(what);
    try {
      const data = await fn();
      changed(data, data.message);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy('');
    }
  };
  const saveRates = () => run('rates', () => http.put(`${API}/${inv._id}/rates`, { rates }).then((r) => r.data));
  const refresh = () => run('refresh', () => http.post(`${API}/${inv._id}/refresh`).then((r) => r.data));

  return (
    <div className="space-y-4">
      <PartyChooser inv={inv} consignees={consignees} onChanged={changed} locked={locked} api={API} />
      <div className="space-y-3 rounded-xl border p-3">
        <div className="flex flex-wrap items-end gap-3">
          {sizes.map((s) => (
            <FormField key={s} label={`Rate per day ${s}' (USD)`} htmlFor={`detRate${s}`} className="w-44">
              <Input id={`detRate${s}`} type="number" min="0" step="0.01" value={rates[s] ?? ''} disabled={locked}
                onChange={(e) => setRates((x) => ({ ...x, [s]: e.target.value }))} className="text-right" />
            </FormField>
          ))}
          <Button onClick={saveRates} disabled={locked || !dirty || Boolean(busy)} title={locked ? 'Locked: this invoice has payments' : 'Make the detention lines from these rates'}>
            {busy === 'rates' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save rates
          </Button>
          <Button variant="outline" onClick={refresh} disabled={locked || Boolean(busy)} title="Read the arrival date, free days and empty-in dates again">
            {busy === 'refresh' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Update days
          </Button>
          <p className="text-xs text-muted-foreground">
            Arrival {fmtDate(inv.arrivalDate)} · {inv.freeDays} free day(s) · USD → {fmtEx(inv.exRate)}. Each size becomes one line: chargeable days × rate.
          </p>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <THead>
              <tr>
                <TH className={th}>Container No</TH>
                <TH className={th}>Size / Type</TH>
                <TH className={th}>Arrival</TH>
                <TH className={th}>Empty In</TH>
                <TH className={cn(th, num)}>Days</TH>
                <TH className={cn(th, num)}>Free</TH>
                <TH className={cn(th, num)}>Charge Days</TH>
              </tr>
            </THead>
            <TBody>
              {inv.items.map((it) => (
                <TR key={String(it.record)}>
                  <TD className={cn(td, 'font-mono font-semibold')}>{it.containerNo}</TD>
                  <TD className={td}>{it.size} {it.containerType}</TD>
                  <TD className={td}>{fmtDate(inv.arrivalDate)}</TD>
                  <TD className={td}>{fmtDate(it.emptyInDate)}</TD>
                  <TD className={cn(td, num)}>{it.days}</TD>
                  <TD className={cn(td, num)}>{inv.freeDays}</TD>
                  <TD className={cn(td, num, 'font-semibold')}>{it.chargeDays}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

/** Bill Process → Import Detention: detention on the containers of BLs arriving here, once they are back empty. */
export default function ImportDetention() {
  const toast = useToast();
  const { cur, name: branchName } = useBranch();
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
      if (res.notes?.length || res.skipped?.length) toast.warning(res.message);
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
  // A BL can be billed when a container is back, not billed yet and past the free days.
  const billable = (r) => r.containers.filter((c) => c.emptyInDate && !c.billedIn && c.chargeDays > 0);
  const ready = rows.filter((r) => billable(r).length);
  const allTicked = ready.length > 0 && ready.every((r) => ticked.has(r.bl.ref));
  const tick = (ref) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(ref)) n.delete(ref);
      else n.add(ref);
      return n;
    });

  const slot = useMemo(
    () => (inv, changed, locked) => <DetentionSlot inv={inv} consignees={consignees} changed={changed} locked={locked} />,
    [consignees]
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Import" highlightedText="Detention"
        description={`Detention on the containers of BLs arriving at ${branchName}: days from the vessel's arrival to the empty-in date (both counted), less the BL's free days.`} />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <FormField label="Vessel – Voyage" htmlFor="dtVessel" className="lg:col-span-2">
            <SearchSelect id="dtVessel" value={vessel} onChange={(v) => setParams(v ? { vessel: v } : {}, { replace: true })} options={vessels}
              placeholder="Type a vessel…" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="Bill Date" htmlFor="dtBill" hint="Invoices made now are dated today">
            <Input id="dtBill" value={data ? fmtDate(data.billDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <FormField label="Arrival Date" htmlFor="dtArr" hint={data && !data.arrivalDate ? 'Not arrived yet (Import → Vessel Arrived)' : ''}>
            <Input id="dtArr" value={data?.arrivalDate ? fmtDate(data.arrivalDate) : ''} readOnly className="bg-muted/40" />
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
          <FileText className="mx-auto mb-2 h-6 w-6" /> Choose a vessel and voyage to see its containers and detention.
        </div>
      ) : (
        data && (
          <>
            <SectionCard
              title={`BLs on ${data.vessel || 'this vessel'}`}
              description={`From ${data.fromBranch.name} · ${rows.length} BL(s) · ${ready.length} with containers to bill`}
              icon={Timer}
              contentClassName="p-0 sm:p-0"
              action={
                <Button onClick={() => make([...ticked])} disabled={!ticked.size || making || !data.rate}>
                  {making ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
                  Make detention invoice{ticked.size > 1 ? `s (${ticked.size})` : ''}
                </Button>
              }
            >
              <div className="overflow-x-auto">
                <Table>
                  <THead>
                    <tr>
                      <TH className={th}>
                        <input type="checkbox" aria-label="Tick every BL with containers to bill" checked={allTicked} disabled={!ready.length}
                          onChange={() => setTicked(allTicked ? new Set() : new Set(ready.map((r) => r.bl.ref)))} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                      </TH>
                      <TH className={th}>BL No</TH>
                      <TH className={th}>Consignee (BL)</TH>
                      <TH className={cn(th, num)}>Free Days</TH>
                      <TH className={cn(th, num)}>Back / Total</TH>
                      <TH className={cn(th, num)}>To Bill</TH>
                      <TH className={th}>Detention Invoices</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {rows.map((r) => {
                      const toBill = billable(r);
                      return (
                        <TR key={r.bl.ref}>
                          <TD className={td}>
                            {toBill.length > 0 && (
                              <input type="checkbox" aria-label={`Tick BL ${r.bl.blNo}`} checked={ticked.has(r.bl.ref)} onChange={() => tick(r.bl.ref)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                            )}
                          </TD>
                          <TD className={cn(td, 'whitespace-nowrap font-mono')}>{r.bl.blNo}</TD>
                          <TD className={cn(td, 'max-w-[14rem] truncate')} title={r.consignee}>{r.consignee || dash}</TD>
                          <TD className={cn(td, num)}>{r.freeDays}</TD>
                          <TD className={cn(td, num)}>{r.containers.filter((c) => c.emptyInDate).length} / {r.containers.length}</TD>
                          <TD className={cn(td, num)}>
                            {toBill.length ? (
                              <Button variant="outline" size="sm" className="h-7" disabled={making || !data.rate} onClick={() => make([r.bl.ref])}>
                                Make ({toBill.length})
                              </Button>
                            ) : (
                              0
                            )}
                          </TD>
                          <TD className={td}>
                            <div className="flex flex-wrap gap-1.5">
                              {r.invoices.map((i) => (
                                <Button key={i._id} variant={openId === i._id ? 'default' : 'outline'} size="sm" className="h-7 font-mono"
                                  onClick={() => setOpenId(openId === i._id ? '' : i._id)} title={`Total ${fmtMoney(i.actualTotal)} · balance ${fmtMoney(i.balanceAmount)}`}>
                                  {i.invAct} <CheckerBadge inv={i} />
                                </Button>
                              ))}
                              {!r.invoices.length && dash}
                            </div>
                          </TD>
                        </TR>
                      );
                    })}
                    {!rows.length && (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-muted-foreground">No import BL on this vessel.</td>
                      </tr>
                    )}
                  </TBody>
                </Table>
              </div>
            </SectionCard>

            <SectionCard title="Containers" icon={CalendarClock} contentClassName="p-0 sm:p-0"
              description="Days count the arrival day and the empty-in day. Containers not back yet cannot be billed.">
              <div className="overflow-x-auto">
                <Table>
                  <THead>
                    <tr>
                      <TH className={th}>Container No</TH>
                      <TH className={th}>Size / Type</TH>
                      <TH className={th}>BL No</TH>
                      <TH className={th}>Arrival</TH>
                      <TH className={th}>Empty In</TH>
                      <TH className={cn(th, num)}>Days</TH>
                      <TH className={cn(th, num)}>Free</TH>
                      <TH className={cn(th, num)}>Charge Days</TH>
                      <TH className={th}>Billed In</TH>
                    </tr>
                  </THead>
                  <TBody>
                    {rows.flatMap((r) =>
                      r.containers.map((c) => (
                        <TR key={`${r.bl.ref}|${c.record}`}>
                          <TD className={cn(td, 'font-mono font-semibold')}>{c.containerNo}</TD>
                          <TD className={td}>{c.size} {c.containerType}</TD>
                          <TD className={cn(td, 'whitespace-nowrap font-mono')}>{r.bl.blNo}</TD>
                          <TD className={cn(td, 'whitespace-nowrap')}>{r.arrivalDate ? fmtDate(r.arrivalDate) : dash}</TD>
                          <TD className={cn(td, 'whitespace-nowrap')}>{c.emptyInDate ? fmtDate(c.emptyInDate) : <span className="text-amber-700">Not back yet</span>}</TD>
                          <TD className={cn(td, num)}>{c.emptyInDate ? c.days : dash}</TD>
                          <TD className={cn(td, num)}>{r.freeDays}</TD>
                          <TD className={cn(td, num, 'font-semibold')}>{c.emptyInDate ? c.chargeDays : dash}</TD>
                          <TD className={cn(td, 'whitespace-nowrap font-mono')}>{c.billedIn || dash}</TD>
                        </TR>
                      ))
                    )}
                  </TBody>
                </Table>
              </div>
            </SectionCard>
          </>
        )
      )}

      {openId && (
        <InvoicePanel
          key={openId}
          id={openId}
          api={API}
          partyWord="Consignee"
          partySlot={slot}
          onlyChargedFirst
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
