import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Container, Loader2, PackageCheck, RefreshCw, Search, Undo2 } from 'lucide-react';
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

const th = 'px-2.5 whitespace-nowrap';
const td = 'px-2.5 py-1.5 text-[13px]';
const dash = <span className="text-slate-300">—</span>;
const STATE = {
  IN: ['success', 'In'],
  WAITING: ['warning', 'Not back yet'],
  NOT_SAILED: ['muted', 'Not sailed'],
  ELSEWHERE: ['info', 'Returned elsewhere'],
  MISSING: ['danger', 'Not found'],
};
const keyOf = (c) => `${c.ref}|${c.record}`;

/**
 * Import → Container Depot In: the empty containers of the BLs arriving here come back to a depot of this branch.
 * Each one taken in becomes Available in this branch's Container Master.
 */
export default function DepotIn() {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const { name: branchName } = useBranch();
  const [params, setParams] = useSearchParams();
  const vessel = params.get('vessel') || '';
  const [vessels, setVessels] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticked, setTicked] = useState(new Set());
  const [form, setForm] = useState({ emptyInDate: todayISO(), depot: '', condition: 'SOUND', remark: '', overrideReason: '' });
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState(null);

  useEffect(() => {
    http.get('/import/bl/options').then((r) => setVessels(r.data.vessels)).catch((err) => setError(apiError(err)));
  }, []);

  const load = useCallback(async () => {
    if (!vessel) return;
    setLoading(true);
    setError('');
    try {
      const d = await http.get('/import/depot-in', { params: { vessel } }).then((r) => r.data);
      setData(d);
      setForm((f) => ({ ...f, depot: f.depot || (d.depots.length === 1 ? d.depots[0].value : '') }));
    } catch (err) {
      setError(apiError(err, 'Could not load the containers'));
    } finally {
      setLoading(false);
    }
  }, [vessel]);

  useEffect(() => {
    setData(null);
    setTicked(new Set());
    load();
  }, [load]);

  const list = data?.containers || [];
  const waiting = list.filter((c) => c.state === 'WAITING');
  const allTicked = waiting.length > 0 && waiting.every((c) => ticked.has(keyOf(c)));
  const tick = (k) =>
    setTicked((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const chosen = waiting.filter((c) => ticked.has(keyOf(c)));
  const noDo = chosen.filter((c) => !c.doNo);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const takeIn = async () => {
    setBusy(true);
    try {
      const res = await http
        .post('/import/depot-in', { ...form, items: chosen.map((c) => ({ bl: c.ref, record: c.record, containerNo: c.containerNo })) })
        .then((r) => r.data);
      if (res.failed.length) toast.warning(res.message);
      else toast.success(res.message);
      setTicked(new Set());
      setForm((f) => ({ ...f, remark: '', overrideReason: '' }));
      await load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const doUndo = async () => {
    setBusy(true);
    try {
      const res = await http.delete(`/import/depot-in/${undo.depotIn._id}`).then((r) => r.data);
      toast.success(res.message);
      setUndo(null);
      await load();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Container" highlightedText="Depot In"
        description={`Empty containers of the BLs arriving at ${branchName} come back to a depot here. Each one taken in becomes Available in this branch's Container Master.`} />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Vessel – Voyage" htmlFor="diVessel" className="lg:col-span-2">
            <SearchSelect id="diVessel" value={vessel} onChange={(v) => setParams(v ? { vessel: v } : {}, { replace: true })} options={vessels}
              placeholder="Type a vessel…" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="Arrival Date" htmlFor="diArr" hint={data && !data.arrivalDate ? 'Not arrived yet (Import → Vessel Arrived)' : ''}>
            <Input id="diArr" value={data?.arrivalDate ? fmtDate(data.arrivalDate) : ''} readOnly className="bg-muted/40" />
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
          <Container className="mx-auto mb-2 h-6 w-6" /> Choose a vessel and voyage to see its containers.
        </div>
      ) : (
        data && (
          <>
            <SectionCard title="Take in the ticked containers" icon={PackageCheck} contentClassName="space-y-3"
              description={chosen.length ? `${chosen.length} container(s) ticked` : 'Tick the containers that came back in the table below.'}>
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <FormField label="Empty In Date" htmlFor="diDate" required>
                  <Input id="diDate" type="date" value={form.emptyInDate} max={todayISO()} min={toInputDate(data.arrivalDate) || undefined} onChange={set('emptyInDate')} />
                </FormField>
                <FormField label="Depot" htmlFor="diDepot" required className="lg:col-span-2"
                  hint={data.depots.length ? '' : <>No depot yet: add one in <Link to="/masters/depots" className="text-link underline">Masters → Depot Master</Link>.</>}>
                  <SearchSelect id="diDepot" value={form.depot} onChange={(v) => setForm((f) => ({ ...f, depot: v }))} options={data.depots} placeholder="Type a depot…" emptyText="No depot in this branch" />
                </FormField>
                <FormField label="Condition" htmlFor="diCond">
                  <Select id="diCond" value={form.condition} onChange={set('condition')}>
                    <option value="SOUND">Sound</option>
                    <option value="DAMAGED">Damaged</option>
                  </Select>
                </FormField>
                <FormField label="Remark" htmlFor="diRemark">
                  <Input id="diRemark" value={form.remark} maxLength={200} onChange={set('remark')} placeholder={form.condition === 'DAMAGED' ? 'What is damaged' : ''} />
                </FormField>
              </div>
              {noDo.length > 0 && (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">
                  {noDo.map((c) => c.containerNo).join(', ')}: the BL has no DO yet.{' '}
                  {isAdmin ? 'As Admin you can take it in with a reason:' : 'Only Admin can take it in (with a reason).'}
                  {isAdmin && (
                    <Input className="mt-2" value={form.overrideReason} maxLength={300} onChange={set('overrideReason')} placeholder="Reason (saved with the Depot In)" aria-label="Reason to take in without a DO" />
                  )}
                </div>
              )}
              <Button onClick={takeIn} disabled={!chosen.length || busy || !form.depot || !form.emptyInDate || (noDo.length > 0 && !isAdmin)}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />} Take in{chosen.length > 1 ? ` (${chosen.length})` : ''}
              </Button>
            </SectionCard>

            <SectionCard title={`Containers on ${data.vessel || 'this vessel'}`} icon={Container} contentClassName="p-0 sm:p-0"
              description={`From ${data.fromBranch.name} · ${list.length} container(s) · ${list.filter((c) => c.state === 'IN').length} in`}>
              <div className="overflow-x-auto">
                <Table>
                  <THead>
                    <tr>
                      <TH className={th}>
                        <input type="checkbox" aria-label="Tick every container not back yet" checked={allTicked} disabled={!waiting.length}
                          onChange={() => setTicked(allTicked ? new Set() : new Set(waiting.map(keyOf)))} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                      </TH>
                      <TH className={th}>Container No</TH>
                      <TH className={th}>Size / Type</TH>
                      <TH className={th}>BL No</TH>
                      <TH className={th}>DO No</TH>
                      <TH className={th}>State</TH>
                      <TH className={th}>Empty In Date</TH>
                      <TH className={th}>Depot</TH>
                      <TH className={th}>Condition</TH>
                      <TH className={th}>Remark</TH>
                      <TH className={th}>By</TH>
                      {isAdmin && <TH className={th}>Undo</TH>}
                    </tr>
                  </THead>
                  <TBody>
                    {list.map((c) => {
                      const k = keyOf(c);
                      const [variant, label] = STATE[c.state] || STATE.MISSING;
                      const d = c.depotIn;
                      return (
                        <TR key={k} className={cn(ticked.has(k) && 'bg-primary/10 hover:bg-primary/10')}>
                          <TD className={td}>
                            {c.state === 'WAITING' && (
                              <input type="checkbox" aria-label={`Tick ${c.containerNo}`} checked={ticked.has(k)} onChange={() => tick(k)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
                            )}
                          </TD>
                          <TD className={cn(td, 'font-mono font-semibold')}>{c.containerNo}</TD>
                          <TD className={td}>{c.size} {c.containerType}</TD>
                          <TD className={cn(td, 'whitespace-nowrap font-mono')}>{c.blNo}</TD>
                          <TD className={cn(td, 'whitespace-nowrap font-mono')}>{c.doNo || <span className="text-amber-700 dark:text-amber-300">No DO</span>}</TD>
                          <TD className={cn(td, 'whitespace-nowrap')}>
                            <Badge variant={variant}>{label}</Badge>
                            {c.returnedElsewhere && (
                              <span className="ml-1 text-xs text-muted-foreground">{c.returnedElsewhere.branch}, {fmtDate(c.returnedElsewhere.date)}</span>
                            )}
                          </TD>
                          <TD className={cn(td, 'whitespace-nowrap')}>{d ? fmtDate(d.emptyInDate) : dash}</TD>
                          <TD className={td}>{d?.depotName || dash}</TD>
                          <TD className={td}>{d ? <Badge variant={d.condition === 'DAMAGED' ? 'danger' : 'success'}>{d.condition === 'DAMAGED' ? 'Damaged' : 'Sound'}</Badge> : dash}</TD>
                          <TD className={cn(td, 'max-w-[14rem] truncate')} title={[d?.remark, d?.override && `Taken in without a DO: ${d.override}`].filter(Boolean).join(' · ')}>
                            {d?.remark || ''}{d?.override ? <span className="text-amber-700 dark:text-amber-300"> {d.remark ? '· ' : ''}No DO: {d.override}</span> : ''}
                          </TD>
                          <TD className={td}>{d?.by || ''}</TD>
                          {isAdmin && (
                            <TD className={td}>
                              {d && (
                                <Button variant="outline" size="sm" className="h-7" onClick={() => setUndo(c)} disabled={busy}>
                                  <Undo2 className="h-3.5 w-3.5" /> Undo
                                </Button>
                              )}
                            </TD>
                          )}
                        </TR>
                      );
                    })}
                    {!list.length && (
                      <tr>
                        <td colSpan={12} className="py-10 text-center text-sm text-muted-foreground">No containers on this vessel.</td>
                      </tr>
                    )}
                  </TBody>
                </Table>
              </div>
            </SectionCard>
          </>
        )
      )}

      <ConfirmDialog
        open={Boolean(undo)}
        onClose={() => setUndo(null)}
        busy={busy}
        title="Undo Depot In?"
        confirmLabel="Undo"
        message={undo ? `${undo.containerNo} goes back on BL ${undo.blNo}'s trip and is removed from this branch's Container Master. Only possible while it is still Available here and not on a detention invoice.` : ''}
        onConfirm={doUndo}
      />
    </div>
  );
}
