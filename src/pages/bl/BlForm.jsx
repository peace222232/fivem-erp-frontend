import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Boxes, Calculator, FileText, Hand, Info, Loader2, Lock, Package, Printer, ReceiptText, Route, Sailboat, Save, Split, Users,
} from 'lucide-react';
import PageHeader from '@/components/dashboard/PageHeader';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/dialog';
import SearchSelect from '@/components/ui/search-select';
import EmptyState from '@/components/ui/empty-state';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import { CONTAINER_STATUSES, fmtDate, toInputDate } from '@/lib/booking';
import {
  BL_BASE, BL_STATUSES, BL_TYPES, BlTypeBadge, HOLD_STATUSES, HoldBadge, LOCK_TEXT, SPLIT_BASE, containerTotals, fmtKgs, isLocked,
} from '@/lib/bl';
import { doTermLines, downloadBlPdf } from '@/lib/blPdf';
import BlTabs from './BlTabs';

const TEXT_FIELDS = [
  'actBlNo', 'shipper', 'shipperAddress', 'consignee', 'consigneeAddress', 'consigneeEmail', 'notify', 'notifyEmail',
  'placeOfAcceptance', 'portOfLoading', 'placeOfDischarge', 'portOfDelivery', 'modeOfTransport', 'route',
  'marksNos', 'descriptionOfGoods', 'packages', 'measurement', 'netWeight', 'grossWeight',
  'freightPayableAt', 'freightAmount', 'placeOfIssue', 'holdNote', 'blType', 'blStatus', 'holdStatus',
];
const NUMS = ['pieces', 'tareWeight', 'netWeight', 'grossWeight'];
const str = (v) => (v === null || v === undefined ? '' : String(v));

function toForm(bl) {
  const f = Object.fromEntries(TEXT_FIELDS.map((k) => [k, str(bl[k])]));
  f.blDate = toInputDate(bl.blDate);
  f.dateOfIssue = toInputDate(bl.dateOfIssue);
  f.noOfOriginals = str(bl.noOfOriginals ?? 3);
  f.refreshDoTerms = false; // Admin: take the DO's freight term and free days again on an SOB BL
  f.containers = (bl.containers || []).map((c) => ({
    ...c,
    agentSeal: str(c.agentSeal),
    customsSeal: str(c.customsSeal),
    ...Object.fromEntries(NUMS.map((k) => [k, str(c[k])])),
  }));
  return f;
}

// Same look as the Input fields, for the big boxes (addresses, marks, description).
const AREA =
  'flex w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none transition-[color,box-shadow] md:text-sm dark:bg-input/30 ' +
  'placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50';
const Area = ({ className, ...props }) => <textarea className={cn(AREA, 'min-h-[84px] resize-y', className)} {...props} />;

const ReadOnly = ({ label, children }) => (
  <div className="space-y-1">
    <div className="text-sm font-medium leading-none text-foreground">{label}</div>
    <div className="flex min-h-9 items-center rounded-md border border-dashed border-border bg-muted/40 px-3 text-sm text-foreground">{children || '—'}</div>
  </div>
);

/** The "BL NO #" picker at the top, as on TransVision. */
function BlPicker({ value, onChange }) {
  const toast = useToast();
  const showError = toast.error;
  const [options, setOptions] = useState([]);
  useEffect(() => {
    http
      .get('/bl/options')
      .then((r) => setOptions(r.data.data.map((b) => ({ value: b._id, label: b.blNo, hint: [b.actBlNo, `Booking ${b.bookingNo}`].filter(Boolean).join(' · ') }))))
      .catch((err) => showError(apiError(err, 'Could not load the BL numbers')));
  }, [showError]);
  return (
    <SearchSelect id="blPick" value={value} onChange={(v) => v && onChange(v)} options={options} allowClear={false}
      placeholder="Type a BL No…" emptyText="No BL found. Make one on Split or Merge BL." />
  );
}

export default function BlForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const chosen = id && id !== 'open' ? id : '';

  const [bl, setBl] = useState(null);
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [errors, setErrors] = useState({});
  const [leaveTo, setLeaveTo] = useState('');

  useEffect(() => {
    if (!chosen) {
      setBl(null);
      setForm(null);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setLoadError('');
    setErrors({});
    http
      .get(`/bl/${chosen}`)
      .then((r) => {
        if (!alive) return;
        const f = toForm(r.data);
        setBl(r.data);
        setForm(f);
        setSaved(JSON.stringify(f));
      })
      .catch((err) => alive && setLoadError(apiError(err, 'Could not load the BL')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [chosen]);

  const dirty = Boolean(form) && JSON.stringify(form) !== saved;
  // Freight term and free days from the DO; an SOB BL keeps the ones it had when it became SOB.
  const terms = form?.refreshDoTerms ? bl?.doTerms?.fromDo : bl?.doTerms;
  const lockedTerms = Boolean(bl?.doTerms?.lockedAt) && !form?.refreshDoTerms && form?.blType === 'SOB';
  const doChanged =
    lockedTerms && doTermLines(bl.doTerms).join() !== doTermLines(bl.doTerms.fromDo).join();
  const locked = isLocked(bl, user);

  // Ask before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const go = useCallback((to) => (dirty ? setLeaveTo(to) : navigate(to)), [dirty, navigate]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setBox = (i, k) => (e) =>
    setForm((f) => ({ ...f, containers: f.containers.map((c, j) => (j === i ? { ...c, [k]: e.target.value } : c)) }));

  const totals = useMemo(() => containerTotals(form?.containers), [form?.containers]);

  /** Copies the container table's totals into Packages / Net / Gross weight. */
  const applyTotals = () =>
    setForm((f) => ({
      ...f,
      packages: totals.pieces ? `${totals.pieces} PACKAGES` : f.packages,
      netWeight: totals.netWeight ? `${fmtKgs(totals.netWeight)} KGS` : f.netWeight,
      grossWeight: totals.grossWeight ? `${fmtKgs(totals.grossWeight)} KGS` : f.grossWeight,
    }));

  const check = () => {
    const e = {};
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    for (const k of ['consigneeEmail', 'notifyEmail']) {
      const bad = form[k].split(/[,;\s]+/).filter(Boolean).find((x) => !email.test(x));
      if (bad) e[k] = `"${bad}" is not a valid email`;
    }
    if (form.holdStatus === 'HOLD' && !form.holdNote.trim()) e.holdNote = 'Write a note when the BL is on HOLD';
    const n = form.noOfOriginals;
    if (n !== '' && (!/^\d$/.test(n))) e.noOfOriginals = 'A whole number from 0 to 9';
    form.containers.forEach((c, i) => {
      for (const k of NUMS) if (c[k] !== '' && !(Number(c[k]) >= 0)) e[`c${i}${k}`] = 'Number, 0 or more';
      if (c.pieces !== '' && !Number.isInteger(Number(c.pieces))) e[`c${i}pieces`] = 'Whole number';
    });
    setErrors(e);
    return !Object.keys(e).length;
  };

  const save = async () => {
    if (!check()) {
      toast.error('Please fix the marked boxes');
      return false;
    }
    setSaving(true);
    try {
      const body = {
        ...form,
        containers: form.containers.map((c) => ({
          container: c.container, agentSeal: c.agentSeal, customsSeal: c.customsSeal, cargoStatus: c.cargoStatus,
          ...Object.fromEntries(NUMS.map((k) => [k, c[k]])),
        })),
      };
      const { data } = await http.put(`/bl/${chosen}`, body);
      const f = toForm(data.bl);
      setBl((b) => ({ ...b, ...data.bl, booking: b.booking, createdBy: b.createdBy, updatedBy: { name: user?.name } }));
      setForm(f);
      setSaved(JSON.stringify(f));
      toast.success(data.message);
      return true;
    } catch (err) {
      toast.error(apiError(err, 'Could not save the BL'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const print = async () => {
    if (dirty && !locked && !(await save())) return;
    setPrinting(true);
    try {
      await downloadBlPdf(chosen);
    } catch (err) {
      toast.error(apiError(err, 'Could not make the BL PDF'));
    } finally {
      setPrinting(false);
    }
  };

  const field = (k, label, props = {}) => (
    <FormField label={label} htmlFor={`bl-${k}`} error={errors[k]} className={props.wrap}>
      {props.area ? (
        <Area id={`bl-${k}`} value={form[k]} onChange={set(k)} disabled={locked} maxLength={props.max} rows={props.rows}
          placeholder={props.placeholder} aria-invalid={Boolean(errors[k])} />
      ) : (
        <Input id={`bl-${k}`} type={props.type || 'text'} value={form[k]} onChange={set(k)} disabled={locked} maxLength={props.max}
          placeholder={props.placeholder} aria-invalid={Boolean(errors[k])} />
      )}
    </FormField>
  );

  const booking = bl?.booking;

  return (
    <div className="space-y-6 pb-4">
      <BlTabs active="form" onGo={go}>
        {form && (
          <>
            <Button variant="outline" onClick={print} disabled={printing || saving} className="h-10">
              {printing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {dirty && !locked ? 'Save & Print' : 'Print PDF'}
            </Button>
            <Button onClick={save} disabled={saving || locked || !dirty} className="h-10 px-5 font-semibold">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </Button>
          </>
        )}
      </BlTabs>

      <PageHeader
        title="Bill of"
        highlightedText="Lading"
        description={bl ? `${bl.blNo} · Booking ${booking?.bookingNo || '—'}` : 'Choose a BL No to fill in its details and print it.'}
      />

      <SectionCard title="BL" icon={FileText} contentClassName="space-y-4"
        action={bl && (
          <span className="flex flex-wrap items-center gap-1">
            <BlTypeBadge type={bl.blType} />
            <Badge variant="muted">{bl.blStatus}</Badge>
            <HoldBadge hold={bl.holdStatus} always />
          </span>
        )}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <FormField label="BL No" htmlFor="blPick">
            <BlPicker value={chosen} onChange={(v) => v !== chosen && go(`${BL_BASE}/${v}`)} />
          </FormField>
          {form && (
            <>
              <FormField label="BL Type" htmlFor="bl-blType">
                <Select id="bl-blType" value={form.blType} onChange={set('blType')} disabled={locked}>
                  {BL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </FormField>
              <FormField label="BL Status" htmlFor="bl-blStatus">
                <Select id="bl-blStatus" value={form.blStatus} onChange={set('blStatus')} disabled={locked}>
                  {BL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </FormField>
              {field('actBlNo', 'Act BL No', { max: 40 })}
              <ReadOnly label="Booking No">
                {booking && <Link to={`/export/booking-shipment/${booking._id}/view`} className="font-mono text-link hover:underline">{booking.bookingNo}</Link>}
                {booking?.doNo && <span className="ml-2 text-xs text-muted-foreground">DO {booking.doNo}</span>}
              </ReadOnly>
              <ReadOnly label="Vessel & Voyage">{bl.vesselVoyage}</ReadOnly>
              <ReadOnly label="Delivery Agent">{booking?.deliveryAgent?.agentName}</ReadOnly>
              <ReadOnly label="Type">{bl.cargoType}</ReadOnly>
            </>
          )}
        </div>
        {!chosen && (
          <p className="rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
            Choose a BL No above. To make a new BL, go to{' '}
            <Link to={SPLIT_BASE} className="font-medium text-link hover:underline">Split or Merge BL</Link>.
          </p>
        )}
        {/* Export → Vessel Sailing: suggest SOB once the containers sailed; a person decides and saves. */}
        {form && !locked && form.blType !== 'SOB' && bl.sailing?.sailed > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-info/30 bg-info/10 px-3 py-2 text-sm" role="status">
            <Sailboat className="h-4 w-4 shrink-0 text-info" />
            <span className="flex-1">
              Vessel sailed on <b className="font-semibold">{fmtDate(bl.sailing.date)}</b>
              {bl.sailing.sailed < bl.sailing.total
                ? ` (${bl.sailing.sailed} of ${bl.sailing.total} containers on this BL)`
                : ' (all containers on this BL)'}
              . Mark this BL as SOB?
            </span>
            <Button size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, blType: 'SOB', blDate: toInputDate(bl.sailing.date) }))}>
              Mark SOB
            </Button>
          </div>
        )}
        {/* Bill Process: RFS / SOB only once the invoice is approved and paid, or marked CREDIT. */}
        {form && bl.payment && (bl.blType === 'DRAFT' || form.blType !== bl.blType) && (
          <PaymentNote payment={bl.payment} blocking={form.blType !== 'DRAFT' && form.blType !== bl.blType} />
        )}
        {form && form.blType === 'SOB' && bl.blType !== 'SOB' && (
          <p className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
            <Info className="mt-0.5 h-4 w-4 shrink-0" /> Once you save it as SOB, only Admin can change this BL.
          </p>
        )}
        {locked && (
          <p className="flex items-start gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" /> {LOCK_TEXT} You can still print it.
          </p>
        )}
      </SectionCard>

      {loading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      )}
      {loadError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{loadError}</p>}

      {form && !loading && (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SectionCard title="Parties" description="Type them exactly as they should print on the BL." icon={Users}>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {field('shipper', 'Shipper', { max: 150, wrap: 'sm:col-span-2' })}
                {field('shipperAddress', 'Shipper Address', { area: true, max: 600, wrap: 'sm:col-span-2' })}
                {field('consignee', 'Consignee', { max: 150, wrap: 'sm:col-span-2' })}
                {field('consigneeAddress', 'Consignee Address', { area: true, max: 600, wrap: 'sm:col-span-2' })}
                {field('consigneeEmail', 'Consignee Email', { max: 200, placeholder: 'name@company.com', wrap: 'sm:col-span-2' })}
                {field('notify', 'Notify', { area: true, max: 800, wrap: 'sm:col-span-2', placeholder: 'Notify party name and address, or SAME AS CONSIGNEE' })}
                {field('notifyEmail', 'Notify Email', { max: 200, placeholder: 'name@company.com', wrap: 'sm:col-span-2' })}
              </div>
            </SectionCard>

            <div className="space-y-6">
              <SectionCard title="Route" description="Filled in from the booking; change any box if the BL must read differently." icon={Route} iconColor="info">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {field('placeOfAcceptance', 'Place of Acceptance', { max: 100 })}
                  {field('portOfLoading', 'Port of Loading', { max: 100 })}
                  {field('placeOfDischarge', 'Place of Discharge', { max: 100 })}
                  {field('portOfDelivery', 'Port of Delivery', { max: 100 })}
                  {field('modeOfTransport', 'Mode / Means of Transport', { max: 100 })}
                  {field('route', 'Route / Place of Transhipment', { max: 200 })}
                </div>
              </SectionCard>

              <SectionCard title="Freight & Issue" icon={Package} iconColor="warning">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {field('freightAmount', 'Freight Amount', { max: 100 })}
                  {field('freightPayableAt', 'Freight Payable At', { max: 100 })}
                  <ReadOnly label="Free Days at FPOD">
                    {terms && <>{Number(terms.freeDays) || 0} DAYS <span className="ml-1.5 text-xs text-muted-foreground">from DO Import Line Detn.</span></>}
                  </ReadOnly>
                  {field('noOfOriginals', "No. of BL's (originals)", { type: 'number', max: 1 })}
                  {field('placeOfIssue', 'Place of Issue', { max: 100 })}
                  {field('dateOfIssue', 'Date of Issue', { type: 'date' })}
                  {field('blDate', 'Date (shipped on board)', { type: 'date' })}
                </div>
              </SectionCard>
            </div>
          </div>

          <SectionCard
            title="Cargo"
            icon={Boxes}
            iconColor="success"
            action={
              <Button variant="outline" size="sm" onClick={applyTotals} disabled={locked || !form.containers.length}
                title="Copy the container table's totals into Packages, Net Weight and Gross Weight">
                <Calculator className="h-4 w-4" /> Use container totals
              </Button>
            }
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {field('marksNos', "Marks & No's", { area: true, max: 2000, rows: 6, wrap: 'md:col-span-1 xl:col-span-1' })}
              <div className="space-y-2 md:col-span-1 xl:col-span-3">
                {field('descriptionOfGoods', 'Description of Goods', { area: true, max: 4000, rows: 6 })}
                {/* Printed in bold right after the description. */}
                <div className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2">
                  {doTermLines(terms).map((t) => (
                    <div key={t} className="font-mono text-sm font-semibold text-foreground">{t}</div>
                  ))}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {form.refreshDoTerms
                      ? 'Taken from the DO again: saved when you press Save.'
                      : lockedTerms
                        ? `Locked when the BL became SOB on ${fmtDate(bl.doTerms.lockedAt)}. Only Admin can update them.`
                        : `From DO ${booking?.doNo || booking?.bookingNo || ''}: Paymode and Import Line Detn. To change them, edit the DO.`}
                  </p>
                  {doChanged && user?.role === 'Admin' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-warning">The DO now says {doTermLines(bl.doTerms.fromDo).join(' · ')}.</span>
                      <Button size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, refreshDoTerms: true }))}>
                        Use DO values
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              {field('packages', 'Packages', { max: 100, placeholder: 'e.g. 1200 BAGS' })}
              {field('measurement', 'Measurement', { max: 100, placeholder: 'e.g. 56.000 CBM' })}
              {field('netWeight', 'Net Weight', { max: 60, placeholder: 'e.g. 24,000.000 KGS' })}
              {field('grossWeight', 'Gross Weight', { max: 60, placeholder: 'e.g. 24,500.000 KGS' })}
            </div>
          </SectionCard>

          <SectionCard
            title={`Containers (${form.containers.length})`}
            description="To add or remove containers, use Split or Merge BL."
            icon={Split}
            iconColor="info"
            action={
              booking && (
                <Link to={`${SPLIT_BASE}?booking=${booking._id}`} className="text-sm font-medium text-link hover:underline">Split or Merge BL</Link>
              )
            }
          >
            <div className="overflow-x-auto rounded-md border">
              <Table className="[&_td]:px-2 [&_th]:px-2 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4">
                <THead>
                  <tr>
                    <TH>Container No</TH>
                    <TH>Size / Type</TH>
                    <TH className="min-w-[110px]">Agent Seal</TH>
                    <TH className="min-w-[110px]">Customs Seal</TH>
                    <TH className="min-w-[76px]">Pieces</TH>
                    <TH className="min-w-[92px]">Status</TH>
                    <TH className="min-w-[96px]">Tare KGS</TH>
                    <TH className="min-w-[96px]">Net KGS</TH>
                    <TH className="min-w-[96px]">Gross KGS</TH>
                  </tr>
                </THead>
                <TBody>
                  {form.containers.map((c, i) => {
                    const box = (k, props = {}) => (
                      <Input aria-label={`${c.containerNo} ${props.label}`} value={c[k]} onChange={setBox(i, k)} disabled={locked}
                        inputMode={props.num ? 'decimal' : undefined} maxLength={30} aria-invalid={Boolean(errors[`c${i}${k}`])}
                        title={errors[`c${i}${k}`]} className="h-8 px-2" />
                    );
                    return (
                      <TR key={String(c.container)}>
                        <TD className="font-mono font-semibold">{c.containerNo}</TD>
                        <TD>{c.size}{c.containerType}</TD>
                        <TD>{box('agentSeal', { label: 'agent seal' })}</TD>
                        <TD>{box('customsSeal', { label: 'customs seal' })}</TD>
                        <TD>{box('pieces', { label: 'pieces', num: true })}</TD>
                        <TD>
                          <Select aria-label={`${c.containerNo} status`} value={c.cargoStatus} onChange={setBox(i, 'cargoStatus')} disabled={locked} className="h-8 w-[84px] px-2 pr-6">
                            {CONTAINER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </Select>
                        </TD>
                        <TD>{box('tareWeight', { label: 'tare weight', num: true })}</TD>
                        <TD>{box('netWeight', { label: 'net weight', num: true })}</TD>
                        <TD>{box('grossWeight', { label: 'gross weight', num: true })}</TD>
                      </TR>
                    );
                  })}
                  {!form.containers.length && (
                    <tr>
                      <td colSpan={9} className="p-0"><EmptyState icon={Boxes}>This BL has no containers.</EmptyState></td>
                    </tr>
                  )}
                  {form.containers.length > 0 && (
                    <tr className="border-t bg-muted/40 text-sm font-semibold">
                      <td className="px-4 py-2" colSpan={4}>Total</td>
                      <td className="px-4 py-2">{totals.pieces}</td>
                      <td />
                      <td className="px-4 py-2">{fmtKgs(totals.tareWeight)}</td>
                      <td className="px-4 py-2">{fmtKgs(totals.netWeight)}</td>
                      <td className="px-4 py-2">{fmtKgs(totals.grossWeight)}</td>
                    </tr>
                  )}
                </TBody>
              </Table>
            </div>
          </SectionCard>

          <SectionCard title="BL Release / Hold" icon={Hand} iconColor={form.holdStatus === 'HOLD' ? 'error' : 'success'}>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <FormField label="Release / Hold Status" htmlFor="bl-holdStatus">
                <Select id="bl-holdStatus" value={form.holdStatus} onChange={set('holdStatus')} disabled={locked}>
                  {HOLD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </FormField>
              <FormField label="Notes" htmlFor="bl-holdNote" error={errors.holdNote} className="md:col-span-3"
                hint="For a BL on HOLD, write why here.">
                <Area id="bl-holdNote" value={form.holdNote} onChange={set('holdNote')} disabled={locked} maxLength={1000} rows={2}
                  className="min-h-[60px]" aria-invalid={Boolean(errors.holdNote)} />
              </FormField>
            </div>
          </SectionCard>

          <p className="text-xs text-muted-foreground">
            Made {fmtDate(bl.createdAt)}{bl.createdBy?.name && ` by ${bl.createdBy.name}`}
            {bl.updatedBy?.name && ` · last changed by ${bl.updatedBy.name}`}
          </p>
        </>
      )}

      <ConfirmDialog
        open={Boolean(leaveTo)}
        onClose={() => setLeaveTo('')}
        onConfirm={() => {
          const to = leaveTo;
          setSaved(JSON.stringify(form));
          setLeaveTo('');
          navigate(to);
        }}
        title="Leave without saving?"
        message="You have changes on this BL that are not saved. They will be lost."
        confirmLabel="Leave"
      />
    </div>
  );
}

/** Whether the BL's invoice lets it become RFS / SOB; red when the chosen BL Type will be refused on save. */
function PaymentNote({ payment, blocking }) {
  if (payment.ok) {
    const credit = payment.invoices.some((i) => i.credit === 'CREDIT' && !i.paid);
    return (
      <p className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-sm text-success" role="status">
        <ReceiptText className="mt-0.5 h-4 w-4 shrink-0" />
        Invoice {payment.invoices.map((i) => i.invAct).join(', ')} {credit ? 'is on CREDIT' : 'is paid'}: this BL can be made RFS or SOB.
      </p>
    );
  }
  return (
    <p
      className={cn(
        'flex flex-wrap items-start gap-x-2 gap-y-1 rounded-xl border px-3 py-2 text-sm',
        blocking ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-warning/30 bg-warning/10 text-warning'
      )}
      role={blocking ? 'alert' : 'status'}
    >
      <ReceiptText className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">
        {blocking ? 'This BL can only be saved as DRAFT. ' : 'Stays DRAFT until paid. '}
        {payment.message}
      </span>
      <Link to="/bill-process/export-invoice" className="font-medium underline">Export Invoice</Link>
    </p>
  );
}
