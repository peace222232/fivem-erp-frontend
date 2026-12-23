import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ClipboardCheck, Eye, FilePlus2, FileText, Loader2, Pencil, Plus, Route, Save, Ship, Trash2, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import SectionCard from '@/components/dashboard/SectionCard';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { StatusPill } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import SearchSelect from '@/components/ui/search-select';
import FormField from '@/components/master/FormField';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import http from '@/api/http';
import { apiError, cn } from '@/lib/utils';
import {
  BL_PREFIX_LINE, BOOKING_STATUSES, DO_NO_RE, LEGS, PAYMODES, TARIFFS,
  bookingToForm, fmtDate, newBooking, newLine,
} from '@/lib/booking';
import BookingTabs, { BOOKING_BASE } from './BookingTabs';
import ContainerLineEditor, { validateLine } from './ContainerLineEditor';

const FREE_DAYS = [
  ['exportLineDetention', 'Export Line Detn.'],
  ['importLineDetention', 'Import Line Detn.'],
  ['exportDemurrage', 'Export Demurrage'],
  ['importDemurrage', 'Import Demurrage'],
];
const textareaClass =
  'flex min-h-[72px] w-full rounded-md border border-input bg-surface px-3 py-2 text-sm shadow-sm ' +
  'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

// After INSERT, the next line keeps the vessel, voyage and dates; container details start empty.
const nextDraft = (line) => ({
  ...line, _id: undefined, quantity: '', containerType: '', noOfBl: '', freightPerCont: '',
  weightPerCont: '', salesDiscount: '', remarks: '', commodity: 'General', imoClass: '', unNo: '',
});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** portalNote: why this Port of Loading cannot be booked here, or ''. */
function validateHeader(f, portalNote) {
  const e = {};
  if (!f.bookingDate) e.bookingDate = 'Booking Date is required';
  if (f.doValidity && f.bookingDate && f.doValidity < f.bookingDate) e.doValidity = 'Cannot be before the Booking Date';
  if (!f.bookingParty) e.bookingParty = 'Choose the Booking Party';
  if (!f.salesperson) e.salesperson = 'Choose the Salesperson';
  if (!f.rateAgreedBy) e.rateAgreedBy = 'Choose who agreed the rate';
  for (const { key, label, required } of LEGS) if (required && !f[key].place) e[key] = `${label} is required`;
  if (portalNote) e.portOfLoading = portalNote;
  for (const [k] of FREE_DAYS) if (f[k] !== '' && !/^\d+$/.test(String(f[k]).trim())) e[k] = 'Whole number of days';
  if (f.doNo && !DO_NO_RE.test(f.doNo.trim())) e.doNo = 'Letters, digits, / and - only (max 20)';
  if (f.lines.length && !f.doNo.trim()) e.doNo = 'DO No is needed while there are container lines';
  return e;
}

export default function BookingForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAdmin } = useAuth();

  const [options, setOptions] = useState(null);
  const [form, setForm] = useState(newBooking);
  const [saved, setSaved] = useState(newBooking);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [serverErrors, setServerErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [refBusy, setRefBusy] = useState(false);

  // Vessel Details editor: the line being typed, what it started as, and which row it edits (-1 = new).
  const [line, setLine] = useState(null);
  const [lineBase, setLineBase] = useState(null);
  const [lineIndex, setLineIndex] = useState(-1);
  const [lineErrors, setLineErrors] = useState({});
  const [depotOut, setDepotOut] = useState({});

  const [leaveTo, setLeaveTo] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const dirty = !same(form, saved) || (line && !same(line, lineBase));

  const startLine = useCallback((draft, index = -1) => {
    setLine(draft);
    setLineBase(draft);
    setLineIndex(index);
    setLineErrors({});
  }, []);

  // Load the dropdown lists and, when editing, the booking itself.
  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([http.get('/bookings/options'), id ? http.get(`/bookings/${id}`) : null])
      .then(([opt, booking]) => {
        if (!alive) return;
        setOptions(opt.data);
        const f = booking ? bookingToForm(booking.data) : newBooking();
        setDepotOut(booking?.data.depotOut || {});
        setForm(f);
        setSaved(f);
        if (f.doNo) startLine(newLine(f.bookingDate));
        else setLine(null);
      })
      .catch((err) => alive && setLoadError(apiError(err, 'Could not load the booking')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, startLine]);

  // Warn before closing the tab with unsaved work.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /* ----- dropdown lists ----- */
  const lists = useMemo(() => {
    if (!options) return null;
    const person = (p) => ({ value: p._id, label: p.name, hint: p.employeeCode });
    const port = (p) => ({ value: p._id, label: p.name, hint: p.code });
    const agentsByPort = new Map();
    for (const a of options.agents) {
      for (const pid of a.ports) {
        if (!agentsByPort.has(pid)) agentsByPort.set(pid, []);
        agentsByPort.get(pid).push(a);
      }
    }
    return {
      parties: options.clients.map((c) => ({ value: c._id, label: c.partyName, hint: c.partyCode })),
      sales: options.people.filter((p) => p.role !== 'Pricing').map(person),
      pricing: options.people.filter((p) => p.role !== 'Salesperson').map(person),
      places: {
        'Sea Port': options.ports.filter((p) => p.type === 'Sea Port').map(port),
        ICD: options.ports.filter((p) => p.type === 'ICD').map(port),
      },
      agentsByPort,
      allAgents: options.agents.map((a) => ({ value: a._id, label: a.agentName, hint: a.agentCode })),
      vessels: options.vessels.map((v) => ({ value: v._id, label: v.vesselName, hint: v.vesselCode })),
      vesselName: new Map(options.vessels.map((v) => [v._id, v.vesselName])),
      carriers: options.carriers.map((c) => ({ value: c._id, label: c.name, hint: c.carrierCode })),
      carrierCode: new Map(options.carriers.map((c) => [c._id, c.carrierCode])),
      depots: options.depots,
      depotName: new Map(options.depots.map((d) => [d._id, d.name])),
      // "depotId|20|GP" → number of Available containers
      stock: new Map(options.stock.map((s) => [`${s.depot}|${s.size}|${s.type}`, s.n])),
      portName: new Map(options.ports.map((p) => [p._id, p.name])),
      // Loading ports of another branch → that branch's portal, e.g. "Mundra"
      portal: new Map(options.ports.filter((p) => p.portal).map((p) => [p._id, p.portal])),
    };
  }, [options]);

  const pol = form.portOfLoading.place;
  // The Port of Loading decides the portal. A booking saved before this rule keeps its port.
  const polPortal = (pol && pol !== saved?.portOfLoading?.place && lists?.portal.get(pol)) || '';
  const portalNote = polPortal
    ? `${lists.portName.get(pol)} belongs to the ${polPortal} portal. Press Change Branch, open ${polPortal} and make this booking there.`
    : '';

  /* ----- depot choices for the line being edited ----- */
  const lineOut = (l) => (l?._id && depotOut[l._id]) || 0;
  const depotChoice = useMemo(() => {
    if (!lists || !line) return { options: [], emptyText: '', warning: '' };
    const polName = lists.portName.get(pol) || 'the Port of Loading';
    const kind = `${line.size}${line.containerType}`;
    const count = (depotId) => lists.stock.get(`${depotId}|${line.size}|${line.containerType}`) || 0;
    const opts = lists.depots
      .filter((d) => d.location === pol && (d._id === line.depotId || (line.containerType && count(d._id) > 0)))
      .map((d) => ({ value: d._id, label: d.name, hint: `${count(d._id)} available` }));
    const emptyText = !line.containerType
      ? 'Choose the container Type first'
      : `No depot at ${polName} has available ${kind} containers. Add them in Container Master.`;
    let warning = '';
    const need = Number(line.quantity) - lineOut(line);
    if (line.depotId && line.containerType && need > 0 && count(line.depotId) < need) {
      warning = `Only ${count(line.depotId)} ${kind} available at ${lists.depotName.get(line.depotId) || 'this depot'}; this line still needs ${need}.`;
    }
    return { options: opts, emptyText, warning };
  }, [lists, line, pol, depotOut]);

  /* ----- field setters ----- */
  // Changing a field clears its message.
  const clearError = (k) => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  const setField = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    clearError(k);
  };
  const set = (k) => (e) => setField(k, e.target.value);

  // Picking a place limits its agent list; a place with only one agent gets it automatically.
  const setPlace = (key, place) => {
    if (key === 'portOfLoading' && place !== form.portOfLoading.place) {
      const busy = form.lines.findIndex((l) => lineOut(l) > 0);
      if (busy >= 0) {
        toast.error(`Line ${busy + 1} has containers out of the depot. Put them back in Container Depot Out before changing the Port of Loading.`);
        return;
      }
      const atOld = form.lines.some((l) => l.depotId) || line?.depotId;
      setForm((f) => ({ ...f, lines: f.lines.map((l) => ({ ...l, depotId: '' })) }));
      if (line?.depotId) setLine((l) => ({ ...l, depotId: '' }));
      if (atOld) toast.success('Depots cleared: choose depots at the new Port of Loading for each line.');
    }
    clearError(key);
    setForm((f) => {
      const agents = (place && lists.agentsByPort.get(place)) || [];
      const keep = agents.some((a) => a._id === f[key].agent);
      const agent = keep ? f[key].agent : agents.length === 1 ? agents[0]._id : '';
      return { ...f, [key]: { place, agent } };
    });
  };
  const setAgent = (key, agent) => setForm((f) => ({ ...f, [key]: { ...f[key], agent } }));

  /* ----- GENERATE REF. / GENERATE DO NO ----- */
  const generateRef = async () => {
    if (form.refNo) {
      toast.error('Reference No already generated');
      return;
    }
    setRefBusy(true);
    try {
      const { data } = await http.post('/bookings/generate-ref');
      setField('refNo', data.refNo);
      toast.success(`Ref No ${data.refNo} generated. Now press GENERATE DO NO.`);
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setRefBusy(false);
    }
  };

  const generateDo = () => {
    if (!form.refNo) {
      toast.error('Press GENERATE REF. first');
      return;
    }
    if (form.doNo) {
      toast.error('DO No already generated');
      return;
    }
    setField('doNo', form.refNo);
    if (!line) startLine(newLine(form.bookingDate));
  };

  /* ----- container lines ----- */
  const insertLine = () => {
    const e = validateLine(line);
    if (line.depotId) {
      const d = lists.depots.find((x) => x._id === line.depotId);
      if (!d) e.depotId = 'This depot no longer exists';
      else if (d.location !== pol) e.depotId = 'This depot is not at the Port of Loading';
    }
    setLineErrors(e);
    if (Object.keys(e).length) {
      toast.error('Check the highlighted fields in Vessel Details');
      return;
    }
    const clean = { ...line, voyage: line.voyage.trim().toUpperCase(), unNo: line.unNo.replace(/^UN\s*/i, '').trim() };
    setForm((f) => {
      const lines = [...f.lines];
      if (lineIndex >= 0) lines[lineIndex] = clean;
      else lines.push(clean);
      return { ...f, lines };
    });
    toast.success(lineIndex >= 0 ? `Line ${lineIndex + 1} updated` : `Line ${form.lines.length + 1} added`);
    startLine(nextDraft(clean));
  };

  // Typing in Vessel Details clears that field's message.
  const changeLine = (next) => {
    setLineErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => next[k] === line[k])));
    setLine(next);
  };

  const editLine = (i) => startLine({ ...form.lines[i] }, i);
  const cancelLine = () => startLine(lineIndex >= 0 ? nextDraft(form.lines[lineIndex]) : newLine(form.bookingDate));
  const removeLine = (i) => {
    const n = lineOut(form.lines[i]);
    if (n) {
      toast.error(`Line ${i + 1} has ${n} container(s) out of the depot. Put them back in Container Depot Out first.`);
      return;
    }
    setForm((f) => ({ ...f, lines: f.lines.filter((_, j) => j !== i) }));
    if (lineIndex === i) startLine(newLine(form.bookingDate));
    else if (lineIndex > i) setLineIndex(lineIndex - 1);
  };

  /* ----- save / leave / delete ----- */
  const save = async () => {
    const e = validateHeader(form, portalNote);
    setErrors(e);
    setServerErrors([]);
    if (line && !same(line, lineBase)) {
      toast.error('Vessel Details has a line that is not inserted yet. Press INSERT, or clear it, before saving.');
      document.getElementById('vessel-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (Object.keys(e).length) {
      toast.error(portalNote || 'Please fill in the highlighted fields');
      return;
    }
    setSaving(true);
    try {
      const body = { ...form, doNo: form.doNo.trim().toUpperCase() };
      const { data } = id ? await http.put(`/bookings/${id}`, body) : await http.post('/bookings', body);
      const f = bookingToForm(data);
      setForm(f);
      setSaved(f);
      toast.success(`Booking ${data.bookingNo} ${id ? 'updated' : 'saved'}`);
      if (!id) navigate(`${BOOKING_BASE}/${data._id}`, { replace: true });
    } catch (err) {
      const details = err.response?.data?.details;
      setServerErrors(Array.isArray(details) && details.length ? details : [apiError(err)]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const go = (to) => (dirty ? setLeaveTo(to) : navigate(to));

  const doDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await http.delete(`/bookings/${id}`);
      toast.success(data.message);
      setSaved(form); // nothing left to warn about
      navigate(BOOKING_BASE);
    } catch (err) {
      toast.error(apiError(err));
      setDeleting(false);
    }
  };

  /* ----- render ----- */
  const header = (
    <BookingTabs active="booking" onGo={go}>
      {id && isAdmin && (
        <Button variant="outline" onClick={() => setConfirmDelete(true)} className="text-red-600">
          <Trash2 className="h-4 w-4" /> Delete
        </Button>
      )}
      <Button variant="outline" onClick={() => go(`${BOOKING_BASE}/new`)}>
        <FilePlus2 className="h-4 w-4" /> ADD NEW BOOKING
      </Button>
      <Button onClick={save} disabled={saving || loading || !lists}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} SAVE
      </Button>
    </BookingTabs>
  );

  if (loading || loadError || !lists) {
    return (
      <div>
        {header}
        <Card className="p-10 text-center text-sm text-muted-foreground">
          {loadError ? <span className="text-red-700">{loadError}</span> : <Loader2 className="mx-auto h-5 w-5 animate-spin" />}
        </Card>
      </div>
    );
  }

  const agentOptions = (place) => (place ? lists.agentsByPort.get(place) || [] : []);

  return (
    <div className="space-y-4 pb-10">
      {header}

      {serverErrors.length > 0 && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p className="font-medium">The booking was not saved:</p>
          <ul className="mt-1 list-disc pl-5">
            {serverErrors.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      )}

      {/* ---------- Booking details ---------- */}
      <SectionCard
        title="Booking Details"
        description="Party, people and terms for this booking."
        icon={FileText}
        contentClassName="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        action={
          id && (
            <div className="flex items-center gap-3">
              <StatusPill status={form.status} />
              <Button variant="outline" size="sm" onClick={() => navigate(`${BOOKING_BASE}/${id}/view`)}>
                <Eye className="h-4 w-4" /> Overview
              </Button>
            </div>
          )
        }
      >
          <FormField label="Booking No" htmlFor="bkNo">
            <Input id="bkNo" value={form.bookingNo} placeholder="Given when you save" disabled className="font-mono" />
          </FormField>
          <FormField label="Booking Date" htmlFor="bkDate" required error={errors.bookingDate}>
            <Input id="bkDate" type="date" value={form.bookingDate} onChange={set('bookingDate')} />
          </FormField>
          <FormField label="DO Validity" htmlFor="bkValidity" error={errors.doValidity}>
            <Input id="bkValidity" type="date" value={form.doValidity} min={form.bookingDate} onChange={set('doValidity')} />
          </FormField>
          <FormField label="Portnet Ref No" htmlFor="bkPortnet">
            <Input id="bkPortnet" value={form.portnetRefNo} onChange={set('portnetRefNo')} maxLength={40} />
          </FormField>

          <FormField label="Booking Party" htmlFor="bkParty" required error={errors.bookingParty} className="sm:col-span-2">
            <SearchSelect id="bkParty" value={form.bookingParty} onChange={(v) => setField('bookingParty', v)}
              options={lists.parties} placeholder="Type a client name…" invalid={Boolean(errors.bookingParty)}
              emptyText="No client found. Add it in Client Master first." />
          </FormField>
          <FormField label="Attention" htmlFor="bkAttn" className="sm:col-span-2">
            <Input id="bkAttn" value={form.attention} onChange={set('attention')} maxLength={100} />
          </FormField>

          <FormField label="Salesperson" htmlFor="bkSales" required error={errors.salesperson} className="sm:col-span-2">
            <SearchSelect id="bkSales" value={form.salesperson} onChange={(v) => setField('salesperson', v)}
              options={lists.sales} placeholder="Choose the salesperson…" invalid={Boolean(errors.salesperson)}
              emptyText="No salesperson. Add one in Sales & Pricing Master." />
          </FormField>
          <FormField label="Rate Agreed By" htmlFor="bkPricing" required error={errors.rateAgreedBy} className="sm:col-span-2">
            <SearchSelect id="bkPricing" value={form.rateAgreedBy} onChange={(v) => setField('rateAgreedBy', v)}
              options={lists.pricing} placeholder="Choose the pricing person…" invalid={Boolean(errors.rateAgreedBy)}
              emptyText="No pricing person. Add one in Sales & Pricing Master." />
          </FormField>

          <FormField label="BL Prefix Line" htmlFor="bkLine">
            <Input id="bkLine" value={BL_PREFIX_LINE} disabled />
          </FormField>
          <FormField label="Paymode" htmlFor="bkPaymode">
            <Select id="bkPaymode" value={form.paymode} onChange={set('paymode')}>
              {PAYMODES.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </FormField>
          <FormField label="Detn. Tariff" htmlFor="bkTariff">
            <Select id="bkTariff" value={form.detnTariff} onChange={set('detnTariff')}>
              {TARIFFS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </FormField>
          <div className="hidden lg:block" />

          <fieldset className="sm:col-span-2 lg:col-span-4">
            <legend className="mb-1 text-xs font-medium text-foreground/80">Free days</legend>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {FREE_DAYS.map(([k, label]) => (
                <FormField key={k} label={label} htmlFor={`bk-${k}`} error={errors[k]}>
                  <Input id={`bk-${k}`} type="number" min="0" step="1" inputMode="numeric" value={form[k]} onChange={set(k)} placeholder="Days" />
                </FormField>
              ))}
            </div>
          </fieldset>
      </SectionCard>

      {/* ---------- Routing ---------- */}
      <SectionCard
        title="Routing"
        description="Each place shows only the agents that cover it (Agent Master)."
        icon={Route}
        iconColor="info"
        contentClassName="space-y-2"
      >
          <div className="hidden grid-cols-[10rem_1fr_1fr] gap-3 px-1 text-xs font-medium text-muted-foreground md:grid">
            <span>Place</span><span>Port / ICD</span><span>BR / Agent</span>
          </div>
          {LEGS.map(({ key, label, kind, required }) => {
            const agents = agentOptions(form[key].place);
            const problem = (key === 'portOfLoading' && portalNote) || errors[key];
            return (
              <div key={key} className="grid grid-cols-1 items-start gap-1 rounded-md border border-transparent md:grid-cols-[10rem_1fr_1fr] md:gap-3">
                <label htmlFor={`leg-${key}`} className="pt-2 text-xs font-medium text-foreground/80">
                  {label}{required && <span className="ml-0.5 text-destructive">*</span>}
                </label>
                <div>
                  <SearchSelect id={`leg-${key}`} value={form[key].place} onChange={(v) => setPlace(key, v)}
                    options={lists.places[kind]} placeholder={kind === 'ICD' ? 'Choose an ICD…' : 'Choose a port…'}
                    invalid={Boolean(problem)} />
                  {problem && <p className="mt-1 text-xs text-red-600">{problem}</p>}
                </div>
                <Select
                  aria-label={`${label} agent`}
                  value={form[key].agent}
                  onChange={(e) => setAgent(key, e.target.value)}
                  disabled={!form[key].place || agents.length === 0}
                >
                  <option value="">
                    {!form[key].place ? '—' : agents.length ? 'Select agent…' : 'No agent covers this place'}
                  </option>
                  {agents.map((a) => (
                    <option key={a._id} value={a._id}>{a.agentName}</option>
                  ))}
                </Select>
              </div>
            );
          })}
          <div className="grid grid-cols-1 items-start gap-1 border-t pt-3 md:grid-cols-[10rem_1fr_1fr] md:gap-3">
            <label htmlFor="deliveryAgent" className="pt-2 text-xs font-medium text-foreground/80">Delivery Agent</label>
            <SearchSelect id="deliveryAgent" value={form.deliveryAgent} onChange={(v) => setField('deliveryAgent', v)}
              options={lists.allAgents} placeholder="Choose an agent…" />
          </div>
      </SectionCard>

      {/* ---------- Vessel details ---------- */}
      <SectionCard
        id="vessel-details"
        className="scroll-mt-4"
        title="Vessel Details"
        description="Generate the Ref and DO numbers, then insert one line per vessel and container type."
        icon={Ship}
        iconColor="success"
        contentClassName="space-y-5"
      >
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="Ref No" htmlFor="bkRef">
              <Input id="bkRef" value={form.refNo} disabled placeholder="—" className="w-28 font-mono" />
            </FormField>
            <Button variant="outline" onClick={generateRef} disabled={refBusy || Boolean(form.refNo)}
              title={form.refNo ? 'Reference No already generated' : undefined}>
              {refBusy && <Loader2 className="h-4 w-4 animate-spin" />} GENERATE REF.
            </Button>
            <FormField label="DO No" htmlFor="bkDo" error={errors.doNo}>
              <Input id="bkDo" value={form.doNo} onChange={set('doNo')} maxLength={20} disabled={!form.doNo && !form.refNo}
                className="w-32 font-mono uppercase" placeholder="—" />
            </FormField>
            <Button variant="outline" onClick={generateDo} disabled={Boolean(form.doNo) || !form.refNo}
              title={!form.refNo ? 'Press GENERATE REF. first' : undefined}>
              GENERATE DO NO
            </Button>
          </div>
          {!line ? (
            <p className="rounded-xl border border-dashed bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              Press <b>GENERATE REF.</b> and then <b>GENERATE DO NO</b> to add vessel and container details.
            </p>
          ) : (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-foreground">
                  {lineIndex >= 0 ? `Editing line ${lineIndex + 1}` : 'New container line'}
                </h4>
              </div>
              <ContainerLineEditor
                line={line}
                onChange={changeLine}
                errors={lineErrors}
                vesselOptions={lists.vessels}
                carrierOptions={lists.carriers}
                depotOptions={depotChoice.options}
                depotEmptyText={depotChoice.emptyText}
                depotWarning={depotChoice.warning}
                polChosen={Boolean(pol)}
                outCount={lineOut(line)}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={insertLine}>
                  {lineIndex >= 0 ? <><Pencil className="h-4 w-4" /> UPDATE LINE</> : <><Plus className="h-4 w-4" /> INSERT</>}
                </Button>
                <Button variant="outline" onClick={cancelLine}>
                  <X className="h-4 w-4" /> {lineIndex >= 0 ? 'Cancel edit' : 'Clear'}
                </Button>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-border/60">
            <Table>
              <THead>
                <tr>
                  <TH className="w-10">#</TH>
                  <TH>Vessel / Voyage</TH>
                  <TH>Containers</TH>
                  <TH>Carrier / Depot</TH>
                  <TH>Status</TH>
                  <TH>Commodity</TH>
                  <TH>ETD</TH>
                  <TH>Cut Off</TH>
                  <TH className="text-right">Freight / Cont</TH>
                  <TH className="w-24">Actions</TH>
                </tr>
              </THead>
              <TBody>
                {form.lines.map((l, i) => (
                  <TR key={l._id || i} className={cn(i === lineIndex && 'bg-primary/10')}>
                    <TD>{i + 1}</TD>
                    <TD>
                      <div className="font-medium">{lists.vesselName.get(l.vessel) || 'Vessel not in master'}</div>
                      <div className="text-xs text-muted-foreground">{l.voyage}</div>
                    </TD>
                    <TD className="whitespace-nowrap">
                      {l.quantity} × {l.size}{l.containerType}
                      {lineOut(l) > 0 && (
                        <div className="text-xs text-amber-700">{lineOut(l)} out of depot</div>
                      )}
                    </TD>
                    <TD className="min-w-[10rem] whitespace-normal text-xs">
                      <div>{l.carrierId ? lists.carrierCode.get(l.carrierId) || 'Carrier not in master' : l.carrier || '—'}</div>
                      <div className="text-muted-foreground">
                        {l.depotId ? lists.depotName.get(l.depotId) || 'Depot not in master' : l.depot || '—'}
                      </div>
                    </TD>
                    <TD>{l.containerStatus}</TD>
                    <TD>
                      {l.commodity}
                      {l.commodity === 'Hazardous' && (
                        <div className="text-xs text-red-700">Class {l.imoClass} · UN {l.unNo}</div>
                      )}
                    </TD>
                    <TD className="whitespace-nowrap">{fmtDate(l.etd)}</TD>
                    <TD className="whitespace-nowrap">{fmtDate(l.cutOffDate)} {l.cutOffTime}</TD>
                    <TD className="text-right">{l.freightPerCont !== '' ? `${l.currency} ${l.freightPerCont}` : ''}</TD>
                    <TD>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => editLine(i)} title="Edit line" aria-label={`Edit line ${i + 1}`}>
                          <Pencil className="h-4 w-4 text-link" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => removeLine(i)} title="Remove line" aria-label={`Remove line ${i + 1}`}>
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </TD>
                  </TR>
                ))}
                {form.lines.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-6 text-center text-sm text-muted-foreground">No container lines yet.</td>
                  </tr>
                )}
              </TBody>
            </Table>
          </div>
      </SectionCard>

      {/* ---------- Status ---------- */}
      <SectionCard
        title="Status"
        description="Where this booking stands, and notes for the team."
        icon={ClipboardCheck}
        iconColor="warning"
        contentClassName="grid grid-cols-1 gap-3 lg:grid-cols-4"
      >
          <FormField label="Booking Status" htmlFor="bkStatus">
            <Select id="bkStatus" value={form.status} onChange={set('status')}>
              {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </FormField>
          <FormField label="Status Remarks" htmlFor="bkStatusRemarks" className="lg:col-span-3">
            <textarea id="bkStatusRemarks" value={form.statusRemarks} onChange={set('statusRemarks')} maxLength={500} rows={2} className={textareaClass} />
          </FormField>
          <FormField label="SRR Note" htmlFor="bkSrr" className="lg:col-span-4"
            hint="Internal only, never emailed. The destination office sees it when making the invoice.">
            <textarea id="bkSrr" value={form.srrNote} onChange={set('srrNote')} maxLength={2000} rows={4} className={textareaClass} />
          </FormField>
      </SectionCard>

      <div className="flex justify-end gap-2">
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} SAVE
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(leaveTo)}
        onClose={() => setLeaveTo(null)}
        onConfirm={() => {
          const to = leaveTo;
          setLeaveTo(null);
          setSaved(form);
          setLine(null);
          navigate(to, { state: { fresh: location.key } });
        }}
        title="Leave without saving?"
        message="This booking has changes that are not saved. They will be lost."
        confirmLabel="Discard changes"
      />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={doDelete}
        busy={deleting}
        title="Delete this booking?"
        message={`Booking ${form.bookingNo} and its ${form.lines.length} container line(s) will be permanently deleted. This cannot be undone.`}
      />
    </div>
  );
}
