import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileCheck2, FileText, Loader2, Printer, RefreshCw, Save, Search, ShieldAlert, Trash2 } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import SearchSelect from '@/components/ui/search-select';
import FormField from '@/components/master/FormField';
import { useAuth, useBranch } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { fmtDate, todayISO, toInputDate } from '@/lib/booking';
import { fmtMoney } from '@/lib/invoice';
import { buildDoPdf } from '@/lib/doPdf';

const th = 'px-2.5 whitespace-nowrap';
const td = 'px-2.5 py-1.5 text-[13px]';
const dash = <span className="text-slate-300">—</span>;
const AREA = 'w-full rounded-md border border-input bg-background px-3 py-1.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring';
const EMPTY = { validTill: '', portDoNo: '', cha: '', customRegNo: '', depot: '', cfsName: '', surveyor: '', destuff: '', remarks: '', overrideReason: '' };

function Info({ label, value, wide, pre }) {
  return (
    <div className={wide ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-sm font-medium text-slate-800 ${pre ? 'whitespace-pre-line' : 'truncate'}`} title={pre ? undefined : value || ''}>
        {value || '—'}
      </div>
    </div>
  );
}

/** The release tick, the DO form, print and delete for one BL. */
function DoPanel({ from, id, vessel, onChanged }) {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [rel, setRel] = useState({ done: false, date: '', remark: '' });
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const apply = useCallback((d) => {
    setData(d);
    const r = d.record;
    setRel({ done: Boolean(d.release.done), date: toInputDate(d.release.date) || todayISO(), remark: d.release.remark || '' });
    setForm(
      r?.doNo
        ? {
            validTill: toInputDate(r.validTill), portDoNo: r.portDoNo || '', cha: r.cha || '', customRegNo: r.customRegNo || '',
            depot: r.depot || '', cfsName: r.cfsName || '', surveyor: r.surveyor || '', destuff: r.destuff || '', remarks: r.remarks || '', overrideReason: '',
          }
        : { ...EMPTY, validTill: toInputDate(d.suggestedValidTill), depot: d.depots.length === 1 ? d.depots[0].value : '' }
    );
  }, []);

  useEffect(() => {
    let alive = true;
    http
      .get(`/import/dos/${from}/${id}`)
      .then((r) => alive && apply(r.data))
      .catch((err) => alive && setError(apiError(err, 'Could not load the BL')));
    return () => {
      alive = false;
    };
  }, [from, id, apply]);

  const act = async (what, fn) => {
    setBusy(what);
    try {
      const res = await fn();
      if (res) {
        toast.success(res.message);
        apply(res);
        onChanged();
      }
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy('');
    }
  };

  const saveRelease = () => act('release', () => http.put(`/import/dos/${from}/${id}/release`, rel).then((r) => r.data));
  const saveDo = () => act('do', () => http.put(`/import/dos/${from}/${id}`, form).then((r) => r.data));
  const print = async () => {
    setBusy('print');
    try {
      const doc = await buildDoPdf(data);
      doc.save(`DO ${data.record.doNo}.pdf`);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the PDF'));
    } finally {
      setBusy('');
    }
  };

  if (error) return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  if (!data) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading the BL…
      </p>
    );
  }

  const { bl, record: r, invoice } = data;
  const issued = Boolean(r?.doNo);
  const { release, hold } = data;
  const released = release.done;
  const blocked = hold.on && !issued;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const needsOverride = !issued && !data.paid;
  // Changes not saved yet: the PDF would print the old DO.
  const changed =
    issued &&
    (form.validTill !== toInputDate(r.validTill) || form.portDoNo.toUpperCase() !== r.portDoNo || form.cha.toUpperCase() !== r.cha ||
      form.customRegNo.toUpperCase() !== r.customRegNo || String(form.depot) !== String(r.depot || '') || form.cfsName.toUpperCase() !== r.cfsName ||
      form.surveyor.toUpperCase() !== r.surveyor || form.destuff !== r.destuff || form.remarks.trim() !== (r.remarks || ''));

  return (
    <div className="space-y-6">
      <SectionCard title={`1. BL release – ${bl.blNo}`} icon={FileCheck2}
        description={
          release.auto
            ? `Released automatically: ${release.remark}. No original BL to collect.`
            : released
              ? `Released on ${fmtDate(release.date)}${release.by?.name ? ` (saved by ${release.by.name})` : ''}.`
              : 'The original BL must be received before the DO.'
        }
        contentClassName="space-y-3">
        {release.auto ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
            <FileCheck2 className="h-4 w-4 text-emerald-700" />
            <span>
              <b className="text-emerald-700">{release.remark}</b> (BL Status {bl.blStatus}) – released{issued ? ` on ${fmtDate(release.date)}` : ''}. No tick needed.
            </span>
          </div>
        ) : (
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[auto_12rem_minmax(0,1fr)_auto]">
          <label className="flex h-10 items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={rel.done} disabled={issued} onChange={(e) => setRel((x) => ({ ...x, done: e.target.checked }))} className="h-4 w-4 accent-[hsl(var(--primary))]" />
            Original BL received / released
          </label>
          <FormField label="Release Date" htmlFor="relDate">
            <Input id="relDate" type="date" value={rel.date} max={todayISO()} disabled={!rel.done || issued} onChange={(e) => setRel((x) => ({ ...x, date: e.target.value }))} />
          </FormField>
          <FormField label="Remark" htmlFor="relRemark">
            <Input id="relRemark" value={rel.remark} maxLength={200} disabled={issued} placeholder="e.g. OBL 3/3 received, telex release" onChange={(e) => setRel((x) => ({ ...x, remark: e.target.value }))} />
          </FormField>
          <Button variant="outline" onClick={saveRelease} disabled={issued || Boolean(busy) || (rel.done === released && rel.date === toInputDate(release.date) && rel.remark === (release.remark || ''))}
            title={issued ? 'The DO is issued: the release cannot change' : 'Save the release'}>
            {busy === 'release' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save release
          </Button>
        </div>
        )}
      </SectionCard>

      <SectionCard
        title={issued ? `2. Delivery Order ${r.doNo}` : '2. Delivery Order'}
        icon={FileText}
        description={
          issued
            ? `Issued on ${fmtDate(r.doDate)}${r.issuedBy?.name ? ` by ${r.issuedBy.name}` : ''}. From ${bl.fromBranch.name}.`
            : `Not issued yet. BL from ${bl.fromBranch.name}. The DO number is given when it is issued.`
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button onClick={saveDo} disabled={!released || blocked || Boolean(busy) || (needsOverride && !isAdmin)}
              title={blocked ? 'The BL is on HOLD' : !released ? 'Save the BL release first' : needsOverride && !isAdmin ? 'Not fully paid: only Admin can issue it' : ''}>
              {busy === 'do' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {issued ? 'Save DO' : 'Issue DO'}
            </Button>
            <Button variant="outline" onClick={print} disabled={!issued || changed || Boolean(busy)} title={!issued ? 'Issue the DO first' : changed ? 'Save your changes first' : 'Download the PDF'}>
              {busy === 'print' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print
            </Button>
            {isAdmin && issued && (
              <Button variant="outline" className="text-red-600" onClick={() => setConfirmDelete(true)} disabled={Boolean(busy)}>
                <Trash2 className="h-4 w-4" /> Delete DO
              </Button>
            )}
          </div>
        }
        contentClassName="space-y-5"
      >
        {hold.on && (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <b>On HOLD.</b> BL {bl.blNo} is on HOLD at {bl.fromBranch.name}{hold.note ? `: ${hold.note}` : ''}.{' '}
              {issued
                ? `This DO was issued before the hold. Check with ${bl.fromBranch.name} before the cargo is delivered.`
                : `The DO can be issued once ${bl.fromBranch.name} sets the BL to RELEASE.`}
            </span>
          </div>
        )}
        <div className={cn('rounded-xl border px-4 py-3 text-sm', data.paid ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-amber-500/30 bg-amber-500/10')}>
          {invoice ? (
            <>
              Import invoice <b className="font-mono">{invoice.invAct}</b>: total {fmtMoney(invoice.actualTotal)}, balance {fmtMoney(invoice.balanceAmount)}.{' '}
              {invoice.checked ? <Badge variant="success">Approved</Badge> : <Badge variant="warning">Not approved</Badge>}{' '}
            </>
          ) : null}
          {data.paid ? <b className="text-emerald-700">Fully paid – the DO can be issued.</b> : <span className="text-amber-800">{data.notPaidWhy}</span>}
          {!invoice && (
            <> <Link to={`/bill-process/import-invoice?vessel=${encodeURIComponent(vessel)}`} className="text-link underline">Bill Process → Import Invoice</Link></>
          )}
          {r?.override?.reason && (
            <div className="mt-1 flex items-center gap-1 text-amber-800">
              <ShieldAlert className="h-4 w-4" /> Issued by {r.override.by?.name || 'Admin'} before full payment: “{r.override.reason}”
            </div>
          )}
        </div>

        {needsOverride && isAdmin && (
          <FormField label="Reason to issue before full payment (Admin)" htmlFor="doOverride" required hint="Saved on the DO.">
            <Input id="doOverride" value={form.overrideReason} maxLength={300} onChange={set('overrideReason')} placeholder="e.g. regular customer, pays monthly" />
          </FormField>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Valid Till" htmlFor="doValid" required hint={`Arrival + ${data.freeDays} free day(s)${data.suggestedValidTill ? `: ${fmtDate(data.suggestedValidTill)}` : ''}`}>
            <Input id="doValid" type="date" value={form.validTill} onChange={set('validTill')} />
          </FormField>
          <FormField label="Port DO No" htmlFor="doPort">
            <Input id="doPort" value={form.portDoNo} maxLength={40} onChange={set('portDoNo')} className="uppercase" />
          </FormField>
          <FormField label="CHA / Clearing Agent" htmlFor="doCha" className="lg:col-span-2">
            <Input id="doCha" value={form.cha} maxLength={150} onChange={set('cha')} className="uppercase" />
          </FormField>
          <FormField label="Custom Reg No" htmlFor="doReg">
            <Input id="doReg" value={form.customRegNo} maxLength={40} onChange={set('customRegNo')} className="uppercase" />
          </FormField>
          <FormField label="Empty Return Depot" htmlFor="doDepot" required className="lg:col-span-2"
            hint={data.depots.length ? '' : <>No depot yet: add one in <Link to="/masters/depots" className="text-link underline">Masters → Depot Master</Link>.</>}>
            <SearchSelect id="doDepot" value={form.depot} onChange={(v) => setForm((f) => ({ ...f, depot: v }))} options={data.depots} placeholder="Type a depot…" emptyText="No depot in this branch" />
          </FormField>
          <FormField label="Destuff" htmlFor="doDestuff">
            <Select id="doDestuff" value={form.destuff} onChange={set('destuff')}>
              <option value="">—</option>
              <option value="FACTORY">Factory</option>
              <option value="DOCK">Dock</option>
            </Select>
          </FormField>
          <FormField label="CFS Name" htmlFor="doCfs" className="lg:col-span-2">
            <Input id="doCfs" value={form.cfsName} maxLength={100} onChange={set('cfsName')} className="uppercase" />
          </FormField>
          <FormField label="Surveyor" htmlFor="doSurveyor" className="lg:col-span-2">
            <Input id="doSurveyor" value={form.surveyor} maxLength={100} onChange={set('surveyor')} className="uppercase" />
          </FormField>
          <FormField label="Remarks" htmlFor="doRemarks" className="sm:col-span-2 lg:col-span-4">
            <textarea id="doRemarks" value={form.remarks} maxLength={500} rows={2} onChange={set('remarks')} className={AREA} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="To" value={issued ? [r.toName, r.toAddress].filter(Boolean).join('\n') : [data.to.name, data.to.address].filter(Boolean).join('\n')} wide pre />
          <Info label="Item No (CAN)" value={data.itemNo} />
          <Info label="Arrival Date" value={data.arrival?.arrivalDate ? fmtDate(data.arrival.arrivalDate) : 'Not arrived yet'} />
          <Info label="BL No" value={bl.blNo} />
          <Info label="BL Date" value={fmtDate(bl.blDate || bl.dateOfIssue)} />
          <Info label="Vessel / Voyage" value={bl.vesselVoyage} />
          <Info label="IGM / MRN" value={[data.arrival?.igmNo, data.arrival?.igmDate ? fmtDate(data.arrival.igmDate) : ''].filter(Boolean).join(' / ')} />
          <Info label="Port of Loading" value={bl.portOfLoading} />
          <Info label="Place of Discharge" value={bl.placeOfDischarge} />
          <Info label="Port of Delivery" value={bl.portOfDelivery} />
          <Info label="Packages / Gross Wt" value={[bl.packages, bl.grossWeight].filter(Boolean).join(' / ')} />
          <Info label="Consignee (BL)" value={[bl.consignee, bl.consigneeAddress].filter(Boolean).join('\n')} wide pre />
          <Info label="Notify" value={bl.notify} wide pre />
          <Info label="Marks & Nos" value={bl.marksNos} wide pre />
          <Info label="Description of Goods" value={bl.descriptionOfGoods} wide pre />
        </div>
        {!issued && !data.to.name && <p className="text-xs text-muted-foreground">“To” is the party of the BL's import invoice, or the BL's consignee when there is no invoice.</p>}

        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <THead>
              <tr>
                <TH className={th}>Container No</TH>
                <TH className={th}>Size</TH>
                <TH className={th}>Type</TH>
                <TH className={th}>Agent Seal</TH>
                <TH className={th}>Customs Seal</TH>
                <TH className={th}>Status</TH>
              </tr>
            </THead>
            <TBody>
              {bl.containers.map((c) => (
                <TR key={c.containerNo}>
                  <TD className={cn(td, 'font-mono font-semibold')}>{c.containerNo}</TD>
                  <TD className={td}>{c.size}</TD>
                  <TD className={td}>{c.containerType}</TD>
                  <TD className={td}>{c.agentSeal || dash}</TD>
                  <TD className={td}>{c.customsSeal || dash}</TD>
                  <TD className={td}>{c.cargoStatus}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </SectionCard>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        busy={busy === 'delete'}
        title="Delete DO?"
        message={`DO ${r?.doNo} for BL ${bl.blNo} will be deleted. The BL release stays. The number is not used again.`}
        onConfirm={() =>
          act('delete', async () => {
            const res = await http.delete(`/import/dos/${from}/${id}`).then((x) => x.data);
            setConfirmDelete(false);
            return res;
          })
        }
      />
    </div>
  );
}

/** Import → Import DO: per BL arriving here, the BL release and the Delivery Order. */
export default function ImportDo() {
  const { name: branchName } = useBranch();
  const [params, setParams] = useSearchParams();
  const vessel = params.get('vessel') || '';
  const open = params.get('bl') || '';
  const [vessels, setVessels] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    http.get('/import/bl/options').then((r) => setVessels(r.data.vessels)).catch((err) => setError(apiError(err)));
  }, []);

  const load = useCallback(async () => {
    if (!vessel) return;
    setLoading(true);
    setError('');
    try {
      setData(await http.get('/import/dos', { params: { vessel } }).then((r) => r.data));
    } catch (err) {
      setError(apiError(err, 'Could not load the BLs'));
    } finally {
      setLoading(false);
    }
  }, [vessel]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const choose = (v, b = '') => setParams(Object.fromEntries(Object.entries({ vessel: v, bl: b }).filter(([, x]) => x)), { replace: true });
  const rows = data?.rows || [];
  const [openFrom, openId] = open.split(':');

  return (
    <div className="space-y-6">
      <PageHeader title="Import" highlightedText="DO"
        description={`Release the BL and issue the Delivery Order for BLs arriving at ${branchName}. The DO is issued once the import invoice is approved and fully paid.`} />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Vessel – Voyage" htmlFor="doVessel" className="lg:col-span-2">
            <SearchSelect id="doVessel" value={vessel} onChange={(v) => choose(v)} options={vessels} placeholder="Type a vessel…" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="Arrival Date" htmlFor="doArr" hint={data && !data.arrivalDate ? 'Not arrived yet (Import → Vessel Arrived)' : ''}>
            <Input id="doArr" value={data?.arrivalDate ? fmtDate(data.arrivalDate) : ''} readOnly className="bg-muted/40" />
          </FormField>
          <div>
            <Button variant="outline" onClick={load} disabled={!vessel || loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Refresh
            </Button>
          </div>
        </div>
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </SectionCard>

      {!vessel ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          <FileText className="mx-auto mb-2 h-6 w-6" /> Choose a vessel and voyage to see its import BLs and their DOs.
        </div>
      ) : (
        data && (
          <SectionCard title={`BLs on ${data.vessel || 'this vessel'}`} description={`From ${data.fromBranch?.name || '—'} · ${rows.length} BL(s) · ${rows.filter((r) => r.doNo).length} with a DO`}
            icon={FileCheck2} contentClassName="p-0 sm:p-0">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <tr>
                    <TH className={th}>Open</TH>
                    <TH className={th}>BL No</TH>
                    <TH className={th}>From</TH>
                    <TH className={th}>Consignee (BL)</TH>
                    <TH className={th}>Cntrs</TH>
                    <TH className={th}>Import Invoice</TH>
                    <TH className={cn(th, 'text-right')}>Balance</TH>
                    <TH className={th}>BL Release</TH>
                    <TH className={th}>DO No</TH>
                    <TH className={th}>DO Date</TH>
                    <TH className={th}>Valid Till</TH>
                  </tr>
                </THead>
                <TBody>
                  {rows.map((r) => {
                    const isOpen = open === r.ref;
                    return (
                      <TR key={r.ref} className={cn(isOpen && 'bg-primary/10 hover:bg-primary/10')}>
                        <TD className={td}>
                          <Button variant={isOpen ? 'default' : 'outline'} size="sm" className="h-7" onClick={() => choose(vessel, isOpen ? '' : r.ref)}>
                            {isOpen ? 'Close' : 'Open'}
                          </Button>
                        </TD>
                        <TD className={cn(td, 'whitespace-nowrap font-mono')}>{r.blNo}</TD>
                        <TD className={td}>{r.fromBranch.name}</TD>
                        <TD className={cn(td, 'max-w-[14rem] truncate')} title={r.consignee}>{r.consignee || dash}</TD>
                        <TD className={cn(td, 'text-right tabular-nums')}>{r.containers}</TD>
                        <TD className={cn(td, 'whitespace-nowrap')}>
                          {r.invoice ? (
                            <>
                              <span className="font-mono">{r.invoice.invAct}</span>{' '}
                              {!r.invoice.checked && <Badge variant="warning">N</Badge>}
                            </>
                          ) : (
                            <span className="text-amber-700">None</span>
                          )}
                        </TD>
                        <TD className={cn(td, 'text-right tabular-nums')}>
                          {r.invoice ? <span className={r.invoice.balanceAmount > 0 ? 'text-amber-700' : 'text-emerald-700'}>{fmtMoney(r.invoice.balanceAmount)}</span> : dash}
                        </TD>
                        <TD className={cn(td, 'whitespace-nowrap')}>
                          {r.release.auto ? (
                            <Badge variant="success" title="Released automatically">{r.blStatus}</Badge>
                          ) : r.release.done ? (
                            <Badge variant="success">{fmtDate(r.release.date)}</Badge>
                          ) : (
                            <Badge variant="muted">Pending</Badge>
                          )}{' '}
                          {r.hold && <Badge variant="danger">HOLD</Badge>}
                        </TD>
                        <TD className={cn(td, 'whitespace-nowrap font-mono')}>
                          {r.doNo || dash} {r.override && <ShieldAlert className="inline h-3.5 w-3.5 text-amber-600" aria-label="Issued by Admin before full payment" />}
                        </TD>
                        <TD className={cn(td, 'whitespace-nowrap')}>{r.doDate ? fmtDate(r.doDate) : dash}</TD>
                        <TD className={cn(td, 'whitespace-nowrap')}>{r.validTill ? fmtDate(r.validTill) : dash}</TD>
                      </TR>
                    );
                  })}
                  {!rows.length && (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-sm text-muted-foreground">No import BL on this vessel.</td>
                    </tr>
                  )}
                </TBody>
              </Table>
            </div>
          </SectionCard>
        )
      )}

      {open && openFrom && openId && <DoPanel key={open} from={openFrom} id={openId} vessel={vessel} onChanged={load} />}
    </div>
  );
}
