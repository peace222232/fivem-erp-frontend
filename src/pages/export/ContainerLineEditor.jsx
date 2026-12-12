import { Input, Select } from '@/components/ui/input';
import SearchSelect from '@/components/ui/search-select';
import FormField from '@/components/master/FormField';
import { COMMODITIES, CONTAINER_STATUSES, CONTAINER_TYPES, SIZES } from '@/lib/booking';

const Group = ({ title, children }) => (
  <fieldset className="space-y-2">
    <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</legend>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{children}</div>
  </fieldset>
);

/** Date + time side by side, e.g. Cut Off 19-12-2026 18:30. */
function DateTime({ label, id, date, time, onDate, onTime, error }) {
  return (
    <FormField label={label} htmlFor={id} error={error} className="col-span-2 md:col-span-1 xl:col-span-2">
      <div className="flex gap-2">
        <Input id={id} type="date" value={date} onChange={onDate} className="min-w-0 flex-1" />
        <Input type="time" value={time} onChange={onTime} className="w-28" aria-label={`${label} time`} />
      </div>
    </FormField>
  );
}

/** "Typed before: …" note for lines saved before Carrier / Depot Master existed. */
const OldText = ({ text }) =>
  text ? <p className="text-xs text-amber-700">Typed before: “{text}”. Choose it from the list.</p> : null;

/**
 * The Vessel Details panel: one container line being added or edited.
 * depotOptions are the depots at the Port of Loading with available containers of this size and type.
 * outCount = containers already out of the depot for this line; then size, type and depot are locked.
 */
export default function ContainerLineEditor({
  line, onChange, errors, vesselOptions, carrierOptions, depotOptions, depotEmptyText, depotWarning, polChosen, outCount = 0,
}) {
  const set = (k) => (e) => onChange({ ...line, [k]: e.target.value });
  const err = (k) => errors[k];
  const hazardous = line.commodity === 'Hazardous';
  const locked = outCount > 0;
  const lockNote = locked ? `${outCount} container(s) are out of the depot for this line` : undefined;

  return (
    <div className="space-y-5">
      <Group title="Vessel">
        <FormField label="Vessel Name" htmlFor="lnVessel" required error={err('vessel')} className="col-span-2">
          <SearchSelect
            id="lnVessel"
            value={line.vessel}
            onChange={(vessel) => onChange({ ...line, vessel })}
            options={vesselOptions}
            placeholder="Type a vessel name…"
            invalid={Boolean(err('vessel'))}
            emptyText="No vessel found. Add it in Vessel Master first."
          />
        </FormField>
        <FormField label="Voyage" htmlFor="lnVoyage" required error={err('voyage')}>
          <Input id="lnVoyage" value={line.voyage} onChange={set('voyage')} maxLength={30} className="uppercase" />
        </FormField>
        <FormField label="Gate of Port" htmlFor="lnGate">
          <Input id="lnGate" value={line.gateOfPort} onChange={set('gateOfPort')} maxLength={60} />
        </FormField>
        <FormField label="Line Code" htmlFor="lnLineCode">
          <Input id="lnLineCode" value={line.lineCode} onChange={set('lineCode')} maxLength={30} />
        </FormField>
        <FormField label="Carrier" htmlFor="lnCarrier" className="col-span-2">
          <SearchSelect
            id="lnCarrier"
            value={line.carrierId}
            onChange={(carrierId) => onChange({ ...line, carrierId })}
            options={carrierOptions}
            placeholder="Choose the vessel operator…"
            emptyText="No carrier found. An Admin adds carriers in Carrier Master."
          />
          {!line.carrierId && <OldText text={line.carrier} />}
        </FormField>
        <FormField label="Via No" htmlFor="lnVia">
          <Input id="lnVia" value={line.viaNo} onChange={set('viaNo')} maxLength={30} />
        </FormField>
        <FormField label="Rot No" htmlFor="lnRot">
          <Input id="lnRot" value={line.rotNo} onChange={set('rotNo')} maxLength={30} />
        </FormField>
      </Group>

      <Group title="Dates & cut-offs">
        <FormField label="ETA" htmlFor="lnEta" error={err('eta')}>
          <Input id="lnEta" type="date" value={line.eta} onChange={set('eta')} />
        </FormField>
        <FormField label="ETD" htmlFor="lnEtd" error={err('etd')}>
          <Input id="lnEtd" type="date" value={line.etd} onChange={set('etd')} />
        </FormField>
        <FormField label="ITA" htmlFor="lnIta" error={err('ita')}>
          <Input id="lnIta" type="date" value={line.ita} onChange={set('ita')} />
        </FormField>
        <div className="hidden xl:col-span-3 xl:block" />
        <DateTime label="Cut Off" id="lnCut" date={line.cutOffDate} time={line.cutOffTime}
          onDate={set('cutOffDate')} onTime={set('cutOffTime')} error={err('cutOffTime')} />
        <DateTime label="Doc Cut" id="lnDocCut" date={line.docCutDate} time={line.docCutTime}
          onDate={set('docCutDate')} onTime={set('docCutTime')} error={err('docCutTime')} />
        <DateTime label="SI Cut" id="lnSiCut" date={line.siCutDate} time={line.siCutTime}
          onDate={set('siCutDate')} onTime={set('siCutTime')} error={err('siCutTime')} />
        <DateTime label="Loadlist Cut" id="lnLlCut" date={line.loadlistCutDate} time={line.loadlistCutTime}
          onDate={set('loadlistCutDate')} onTime={set('loadlistCutTime')} error={err('loadlistCutTime')} />
      </Group>

      <Group title="Containers">
        <FormField label="Quantity" htmlFor="lnQty" required error={err('quantity')}>
          <Input id="lnQty" type="number" min="1" step="1" inputMode="numeric" value={line.quantity} onChange={set('quantity')} />
        </FormField>
        <FormField label="Size" htmlFor="lnSize" required error={err('size')}>
          <Select id="lnSize" value={line.size} onChange={set('size')} disabled={locked} title={lockNote}>
            {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </FormField>
        <FormField label="Type" htmlFor="lnType" required error={err('containerType')}>
          <Select id="lnType" value={line.containerType} onChange={set('containerType')} disabled={locked} title={lockNote}>
            <option value="">Select…</option>
            {CONTAINER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </FormField>
        <FormField label="Status" htmlFor="lnStatus" required error={err('containerStatus')}>
          <Select id="lnStatus" value={line.containerStatus} onChange={set('containerStatus')}>
            {CONTAINER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </FormField>
        <FormField label="No. of BL" htmlFor="lnBl" error={err('noOfBl')}>
          <Input id="lnBl" type="number" min="0" step="1" inputMode="numeric" value={line.noOfBl} onChange={set('noOfBl')} />
        </FormField>
        <FormField label="Container Line" htmlFor="lnContLine">
          <Input id="lnContLine" value={line.containerLine} disabled />
        </FormField>
        <FormField label="Depot" htmlFor="lnDepot" className="col-span-2 xl:col-span-3" error={err('depotId')}
          hint={locked ? lockNote : polChosen ? 'Depots at the Port of Loading with available containers of this size and type' : undefined}>
          <SearchSelect
            id="lnDepot"
            value={line.depotId}
            onChange={(depotId) => onChange({ ...line, depotId })}
            options={depotOptions}
            disabled={!polChosen || locked}
            placeholder={polChosen ? 'Choose the depot…' : 'Choose the Port of Loading first'}
            emptyText={depotEmptyText}
            invalid={Boolean(err('depotId'))}
          />
          {!line.depotId && <OldText text={line.depot} />}
          {depotWarning && <p className="text-xs font-medium text-amber-700">{depotWarning}</p>}
        </FormField>
      </Group>

      <Group title="Freight & cargo">
        <FormField label="Currency" htmlFor="lnCurrency">
          <Select id="lnCurrency" value={line.currency} onChange={set('currency')}>
            <option value="$">$ (USD)</option>
            <option value="C">C (Local)</option>
          </Select>
        </FormField>
        <FormField label="Freight / Cont" htmlFor="lnFreight" error={err('freightPerCont')}>
          <Input id="lnFreight" type="number" min="0" step="any" value={line.freightPerCont} onChange={set('freightPerCont')} />
        </FormField>
        <FormField label="Sales Discount" htmlFor="lnDiscount" error={err('salesDiscount')}>
          <Input id="lnDiscount" type="number" min="0" step="any" value={line.salesDiscount} onChange={set('salesDiscount')} />
        </FormField>
        <FormField label="Weight / Cont" htmlFor="lnWeight" error={err('weightPerCont')}>
          <Input id="lnWeight" type="number" min="0" step="any" value={line.weightPerCont} onChange={set('weightPerCont')} />
        </FormField>
        <FormField label="Commodity" htmlFor="lnCommodity">
          <Select id="lnCommodity" value={line.commodity} onChange={set('commodity')}>
            {COMMODITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </FormField>
        {hazardous ? (
          <>
            <FormField label="Class" htmlFor="lnClass" required error={err('imoClass')}>
              <Input id="lnClass" value={line.imoClass} onChange={set('imoClass')} maxLength={10} placeholder="e.g. 3" />
            </FormField>
            <FormField label="UN No." htmlFor="lnUn" required error={err('unNo')}>
              <Input id="lnUn" value={line.unNo} onChange={set('unNo')} maxLength={4} inputMode="numeric" placeholder="e.g. 1263" />
            </FormField>
          </>
        ) : null}
        <FormField label="Commodity Description" htmlFor="lnCommDesc" className="col-span-2 md:col-span-3 xl:col-span-6">
          <Input id="lnCommDesc" value={line.commodityDescription} onChange={set('commodityDescription')} maxLength={300} />
        </FormField>
      </Group>

      <Group title="Other details">
        <FormField label="S.A. Code" htmlFor="lnSa">
          <Input id="lnSa" value={line.saCode} onChange={set('saCode')} maxLength={30} />
        </FormField>
        <FormField label="Ship ID" htmlFor="lnShipId">
          <Input id="lnShipId" value={line.shipId} onChange={set('shipId')} maxLength={30} />
        </FormField>
        <FormField label="SCN Code" htmlFor="lnScn">
          <Input id="lnScn" value={line.scnCode} onChange={set('scnCode')} maxLength={30} />
        </FormField>
        <FormField label="Port DO No." htmlFor="lnPortDo">
          <Input id="lnPortDo" value={line.portDoNo} onChange={set('portDoNo')} maxLength={30} />
        </FormField>
        <FormField label="Shipper Name" htmlFor="lnShipper" className="col-span-2">
          <Input id="lnShipper" value={line.shipperName} onChange={set('shipperName')} maxLength={120} />
        </FormField>
        <FormField label="Feeder Vessel" htmlFor="lnFeeder">
          <Input id="lnFeeder" value={line.feederVessel} onChange={set('feederVessel')} maxLength={80} />
        </FormField>
        <FormField label="Feeder Voyage" htmlFor="lnFeederVoy">
          <Input id="lnFeederVoy" value={line.feederVoyage} onChange={set('feederVoyage')} maxLength={30} />
        </FormField>
        <FormField label="Feeder ETD" htmlFor="lnFeederEtd" error={err('feederEtd')}>
          <Input id="lnFeederEtd" type="date" value={line.feederEtd} onChange={set('feederEtd')} />
        </FormField>
        <div className="hidden xl:col-span-3 xl:block" />
        <FormField label="Remarks" htmlFor="lnRemarks" className="col-span-2 md:col-span-3 xl:col-span-6">
          <Input id="lnRemarks" value={line.remarks} onChange={set('remarks')} maxLength={300} />
        </FormField>
      </Group>
    </div>
  );
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isWhole = (v) => /^\d+$/.test(String(v).trim());
const isAmount = (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0);

/** Same rules as the server, checked before INSERT so mistakes show next to the field. */
export function validateLine(line) {
  const e = {};
  if (!line.vessel) e.vessel = 'Choose the vessel';
  if (!line.voyage.trim()) e.voyage = 'Voyage is required';
  if (!isWhole(line.quantity) || Number(line.quantity) < 1) e.quantity = 'Whole number, at least 1';
  if (!line.size) e.size = 'Choose 20 or 40';
  if (!line.containerType) e.containerType = 'Choose the type';
  if (!line.containerStatus) e.containerStatus = 'Choose FCL, LCL or MTY';
  if (line.noOfBl !== '' && !isWhole(line.noOfBl)) e.noOfBl = 'Whole number';
  for (const k of ['freightPerCont', 'weightPerCont', 'salesDiscount']) if (!isAmount(line[k])) e[k] = 'Must be 0 or more';
  for (const k of ['cutOffTime', 'docCutTime', 'siCutTime', 'loadlistCutTime']) {
    if (line[k] && !TIME_RE.test(line[k])) e[k] = 'Time must be HH:MM';
  }
  if (line.commodity === 'Hazardous') {
    if (!line.imoClass.trim()) e.imoClass = 'Required for hazardous cargo';
    if (!/^\d{4}$/.test(line.unNo.trim().replace(/^UN\s*/i, ''))) e.unNo = '4 digits, e.g. 1263';
  }
  return e;
}
