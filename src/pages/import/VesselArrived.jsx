import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Anchor, FileText, Loader2, Save, Search } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import EmptyState from '@/components/ui/empty-state';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import { BlTypeBadge } from '@/lib/bl';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate, todayISO, toInputDate } from '@/lib/booking';
import { containerCount, importBlPath } from '@/lib/importBl';

const ROUTE = [
  ['inlandFrom', 'ICD From'],
  ['portOfLoading', 'POL'],
  ['transhipment1', 'T/S Port'],
  ['transhipment2', 'T/S Port 1'],
  ['transhipment3', 'T/S Port 2'],
  ['portOfDestination', 'FPOD'],
  ['inlandTo', 'ICD To'],
];
const portText = (p) => (p ? `${p.name} (${p.code})` : '');
const EMPTY_FORM = { arrivalDate: '', igmNo: '', igmDate: '' };

/**
 * Import → Vessel Arrived: the day a vessel bringing other branches' BLs arrived here, with its IGM / MRN.
 * Saved once per vessel and voyage; every BL on it shows the arrival.
 */
export default function VesselArrived() {
  const toast = useToast();
  const showError = toast.error;
  const [params, setParams] = useSearchParams();
  const vessel = params.get('vessel') || '';

  const [vessels, setVessels] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    http
      .get('/import/bl/options')
      .then((r) => setVessels(r.data.vessels))
      .catch((err) => showError(apiError(err, 'Could not load the vessels')));
  }, [showError]);

  useEffect(() => {
    setData(null);
    if (!vessel) return undefined;
    let alive = true;
    setLoading(true);
    http
      .get('/import/arrivals', { params: { vessel } })
      .then((r) => {
        if (!alive) return;
        const a = r.data.arrival;
        setData(r.data);
        setForm(a ? { arrivalDate: toInputDate(a.arrivalDate), igmNo: a.igmNo || '', igmDate: toInputDate(a.igmDate) } : EMPTY_FORM);
      })
      .catch((err) => alive && showError(apiError(err, 'Could not load the vessel')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [vessel, reloadKey, showError]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    if (!form.arrivalDate) return toast.error('Arrival Date is required');
    if (form.arrivalDate > todayISO()) return toast.error('Arrival Date cannot be in the future');
    setSaving(true);
    try {
      const { data: res } = await http.put('/import/arrivals', { vessel, ...form });
      toast.success(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const a = data?.arrival;
  return (
    <div className="space-y-6">
      <PageHeader title="Vessel" highlightedText="Arrived" description="Record the day a vessel arrived, with its IGM / MRN. It is saved for every BL on that vessel." />

      <SectionCard title="Choose the vessel" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Vessel – Voyage" htmlFor="vaVessel" className="sm:col-span-2 lg:col-span-1">
            <SearchSelect id="vaVessel" value={vessel} onChange={(v) => setParams(v ? { vessel: v } : {}, { replace: true })} options={vessels}
              placeholder="Type a vessel…" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="Arrival Date" htmlFor="vaDate" required>
            <Input id="vaDate" type="date" value={form.arrivalDate} max={todayISO()} onChange={set('arrivalDate')} disabled={!data} />
          </FormField>
          <FormField label="IGM / MRN No" htmlFor="vaIgm">
            <Input id="vaIgm" value={form.igmNo} maxLength={40} onChange={set('igmNo')} className="uppercase" disabled={!data} />
          </FormField>
          <FormField label="IGM Date" htmlFor="vaIgmDate">
            <Input id="vaIgmDate" type="date" value={form.igmDate} onChange={set('igmDate')} disabled={!data} />
          </FormField>
        </div>
        {data && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {a
                ? `Saved${a.updatedBy?.name ? ` by ${a.updatedBy.name}` : ''} on ${fmtDate(a.updatedAt)}.`
                : 'Not arrived yet.'}{' '}
              {data.sailDate ? `Sailed on ${fmtDate(data.sailDate)}.` : ''}
            </p>
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </Button>
          </div>
        )}
      </SectionCard>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading the vessel…
        </p>
      )}
      {!loading && !data && (
        <EmptyState icon={Anchor} title="No vessel chosen">
          Choose a vessel and voyage that brings import BLs to this branch.
        </EmptyState>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-4 xl:grid-cols-7">
            {ROUTE.map(([key, label]) => (
              <div key={key} className="min-w-0">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
                <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100" title={portText(data.route[key])}>
                  {portText(data.route[key]) || '—'}
                </div>
              </div>
            ))}
          </div>

          <SectionCard title={`BLs on this vessel (${data.bls.length})`} icon={FileText}
            description={`From ${data.vessel.fromBranch.name}. The arrival above is saved for all of them.`} contentClassName="p-0">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <tr>
                    <TH>BL No</TH>
                    <TH>BL Type</TH>
                    <TH>Consignee</TH>
                    <TH>Containers</TH>
                    <TH>CAN</TH>
                  </tr>
                </THead>
                <TBody>
                  {data.bls.map((bl) => (
                    <TR key={bl._id}>
                      <TD className="whitespace-nowrap font-mono font-semibold">
                        <Link className="text-link hover:underline" to={importBlPath(bl)}>{bl.blNo}</Link>
                      </TD>
                      <TD><BlTypeBadge type={bl.blType} /></TD>
                      <TD className="max-w-[260px] truncate" title={bl.consignee}>{(bl.consignee || '').split('\n')[0] || '—'}</TD>
                      <TD className="whitespace-nowrap">{containerCount(bl.containers)}</TD>
                      <TD className="whitespace-nowrap">
                        <Link className="text-link hover:underline" to={`/import/cargo-arrival-notice?vessel=${encodeURIComponent(vessel)}&bl=${bl.fromBranch.code}:${bl._id}`}>
                          {bl.canDate ? fmtDate(bl.canDate) : 'Make CAN'}
                        </Link>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}
