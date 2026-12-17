import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Loader2, Printer, Save, Search } from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import EmptyState from '@/components/ui/empty-state';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import http from '@/api/http';
import { apiError } from '@/lib/utils';
import { fmtDate, todayISO, toInputDate } from '@/lib/booking';
import { buildCanPdf } from '@/lib/canPdf';

/** One read-only value with its label. */
function Info({ label, value, wide, pre }) {
  return (
    <div className={wide ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-sm font-medium text-slate-800 dark:text-slate-100 ${pre ? 'whitespace-pre-line' : 'truncate'}`} title={pre ? undefined : value || ''}>
        {value || '—'}
      </div>
    </div>
  );
}

const blKey = (bl) => `${bl.fromBranch.code}:${bl._id}`;

/**
 * Import → Cargo Arrival Notice: the notice sent to the consignee before (or when) the cargo arrives.
 * Choose the vessel, then the BL; most of it comes from the BL. CAN Date, ETA and Item No are typed here.
 */
export default function CargoArrivalNotice() {
  const toast = useToast();
  const showError = toast.error;
  const [params, setParams] = useSearchParams();
  const vessel = params.get('vessel') || '';
  const chosenBl = params.get('bl') || '';

  const [vessels, setVessels] = useState([]);
  const [bls, setBls] = useState([]);
  const [loadingBls, setLoadingBls] = useState(false);
  const [data, setData] = useState(null); // { bl, can, arrival, company }
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ canDate: todayISO(), eta: '', itemNo: '' });
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    http
      .get('/import/bl/options')
      .then((r) => setVessels(r.data.vessels))
      .catch((err) => showError(apiError(err, 'Could not load the vessels')));
  }, [showError]);

  // The vessel's BLs.
  useEffect(() => {
    if (!vessel) return setBls([]);
    let alive = true;
    setLoadingBls(true);
    http
      .get('/import/bl', { params: { vessel, limit: 100 } })
      .then((r) => alive && setBls(r.data.data))
      .catch((err) => alive && showError(apiError(err, 'Could not load the BLs')))
      .finally(() => alive && setLoadingBls(false));
    return () => {
      alive = false;
    };
  }, [vessel, reloadKey, showError]);

  // The chosen BL with its CAN.
  useEffect(() => {
    setData(null);
    if (!chosenBl) return undefined;
    const [from, id] = chosenBl.split(':');
    let alive = true;
    setLoading(true);
    http
      .get(`/import/can/${from}/${id}`)
      .then((r) => {
        if (!alive) return;
        const { can, arrival } = r.data;
        setData(r.data);
        setForm({
          canDate: toInputDate(can?.canDate) || todayISO(),
          eta: toInputDate(can?.eta) || toInputDate(arrival?.arrivalDate) || '',
          itemNo: can?.itemNo || '',
        });
      })
      .catch((err) => alive && showError(apiError(err, 'Could not load the BL')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [chosenBl, reloadKey, showError]);

  const choose = (v, b = '') => setParams(Object.fromEntries(Object.entries({ vessel: v, bl: b }).filter(([, x]) => x)), { replace: true });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (!form.canDate) return toast.error('CAN Date is required');
    const bl = data.bl;
    setSaving(true);
    try {
      const { data: res } = await http.put(`/import/can/${bl.fromBranch.code}/${bl._id}`, form);
      toast.success(res.message);
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const print = async () => {
    setPrinting(true);
    try {
      const doc = await buildCanPdf(data);
      doc.save(`CAN ${data.bl.blNo.replace(/\//g, '-')}.pdf`);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the PDF'));
    } finally {
      setPrinting(false);
    }
  };

  const blOptions = bls.map((b) => ({
    value: blKey(b),
    label: `${b.blNo} – ${(b.consignee || '').split('\n')[0] || 'no consignee'}`,
    hint: b.canDate ? `CAN ${fmtDate(b.canDate)}` : 'No CAN yet',
  }));
  const bl = data?.bl;
  const saved = Boolean(data?.can);
  // Unsaved changes: Print would show the old notice.
  const changed =
    saved &&
    (form.canDate !== toInputDate(data.can.canDate) || form.eta !== toInputDate(data.can.eta) || form.itemNo.toUpperCase() !== (data.can.itemNo || ''));

  return (
    <div className="space-y-6">
      <PageHeader title="Cargo Arrival" highlightedText="Notice" description="The notice to the consignee that their cargo is arriving. Choose the vessel, then the BL." />

      <SectionCard title="Choose the BL" icon={Search} contentClassName="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2">
          <FormField label="Vessel – Voyage" htmlFor="canVessel">
            <SearchSelect id="canVessel" value={vessel} onChange={(v) => choose(v)} options={vessels}
              placeholder="Type a vessel…" emptyText="No import BLs yet" />
          </FormField>
          <FormField label="BL No" htmlFor="canBl">
            <SearchSelect id="canBl" value={chosenBl} onChange={(b) => choose(vessel, b)} options={blOptions} disabled={!vessel || loadingBls}
              placeholder={vessel ? (loadingBls ? 'Loading…' : 'Type a BL No…') : 'Choose a vessel first'} emptyText="No BLs on this vessel" />
          </FormField>
        </div>
      </SectionCard>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading the BL…
        </p>
      )}

      {!loading && !bl && (
        <EmptyState icon={FileText} title="No BL chosen">
          Choose a vessel and a BL to make its Cargo Arrival Notice.
        </EmptyState>
      )}

      {bl && (
        <>
          <SectionCard
            title={`Cargo Arrival Notice – ${bl.blNo}`}
            icon={FileText}
            description={
              saved
                ? `Saved${data.can.updatedBy?.name ? ` by ${data.can.updatedBy.name}` : ''} on ${fmtDate(data.can.updatedAt)}. From ${bl.fromBranch.name}.`
                : `Not saved yet. BL from ${bl.fromBranch.name}.`
            }
            action={
              <div className="flex gap-2">
                <Button onClick={save} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
                </Button>
                <Button variant="outline" onClick={print} disabled={!saved || changed || printing}
                  title={!saved ? 'Save first' : changed ? 'Save your changes first' : 'Download the PDF'}>
                  {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print
                </Button>
              </div>
            }
            contentClassName="space-y-5"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField label="CAN Date" htmlFor="canDate" required>
                <Input id="canDate" type="date" value={form.canDate} onChange={set('canDate')} />
              </FormField>
              <FormField label="ETA" htmlFor="canEta" hint={data.arrival ? `Vessel arrived ${fmtDate(data.arrival.arrivalDate)}` : 'Expected arrival date'}>
                <Input id="canEta" type="date" value={form.eta} onChange={set('eta')} />
              </FormField>
              <FormField label="Item No" htmlFor="canItem">
                <Input id="canItem" value={form.itemNo} maxLength={20} onChange={set('itemNo')} className="uppercase" />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <Info label="BL No" value={bl.blNo} />
              <Info label="BL Date" value={fmtDate(bl.blDate)} />
              <Info label="Vessel / Voyage" value={bl.vesselVoyage} />
              <Info label="From" value={bl.fromBranch.name} />
              <Info label="Port of Loading" value={bl.portOfLoading} />
              <Info label="Place of Discharge" value={bl.placeOfDischarge} />
              <Info label="Port of Delivery" value={bl.portOfDelivery} />
              <Info label="Packages / Gross Wt" value={[bl.packages, bl.grossWeight].filter(Boolean).join(' / ')} />
              <Info label="IGM / MRN No" value={data.arrival?.igmNo || 'From Vessel Arrived'} />
              <Info label="IGM Date" value={data.arrival?.igmDate ? fmtDate(data.arrival.igmDate) : 'From Vessel Arrived'} />
              <Info label="Arrival Date" value={data.arrival?.arrivalDate ? fmtDate(data.arrival.arrivalDate) : 'Not arrived yet'} wide />
              <Info label="Shipper" value={[bl.shipper, bl.shipperAddress].filter(Boolean).join('\n')} wide pre />
              <Info label="Consignee" value={[bl.consignee, bl.consigneeAddress].filter(Boolean).join('\n')} wide pre />
              <Info label="Notify" value={bl.notify} wide pre />
              <Info label="Marks & Nos" value={bl.marksNos} wide pre />
              <Info label="Description of Goods" value={bl.descriptionOfGoods} wide pre />
            </div>
          </SectionCard>

          <SectionCard title={`Containers (${bl.containers.length})`} icon={FileText} contentClassName="p-0">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <tr>
                    <TH>Container No</TH>
                    <TH>Size</TH>
                    <TH>Type</TH>
                    <TH>Agent Seal</TH>
                    <TH>Customs Seal</TH>
                    <TH>Pieces</TH>
                    <TH>Status</TH>
                  </tr>
                </THead>
                <TBody>
                  {bl.containers.map((c) => (
                    <TR key={c.containerNo}>
                      <TD className="font-mono font-semibold">{c.containerNo}</TD>
                      <TD>{c.size}</TD>
                      <TD>{c.containerType}</TD>
                      <TD>{c.agentSeal || '—'}</TD>
                      <TD>{c.customsSeal || '—'}</TD>
                      <TD>{c.pieces ?? '—'}</TD>
                      <TD>{c.cargoStatus}</TD>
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
