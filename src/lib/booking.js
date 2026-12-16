// Shared lists, defaults and formatting for Export → Booking Shipment.
import { todayIn } from './branch';

export const BL_PREFIX_LINE = 'FIVEM SHIPPING';
export const PAYMODES = ['Prepaid', 'Collect'];
export const TARIFFS = [
  { value: '$', label: '$ – US Dollar' },
  { value: 'C', label: 'C – Local currency of POL' },
];
export const BOOKING_STATUSES = ['Pending', 'Done', 'Cancelled'];
export const SIZES = ['20', '40'];
export const CONTAINER_TYPES = ['DC', 'DV', 'FR', 'GP', 'GV', 'HC', 'HD', 'HQ', 'ISO', 'OT', 'RF', 'SD', 'SR'];
export const CONTAINER_STATUSES = ['FCL', 'LCL', 'MTY'];
export const COMMODITIES = ['General', 'Hazardous', 'ODC'];
export const DEFAULT_CUT_OFF_TIME = '18:30';
export const DO_NO_RE = /^[A-Za-z0-9/-]{1,20}$/;

// Route legs in order: key, label, kind of place.
export const LEGS = [
  { key: 'inlandFrom', label: 'Inland From', kind: 'ICD' },
  { key: 'portOfLoading', label: 'Port of Loading', kind: 'Sea Port', required: true },
  { key: 'transhipment1', label: 'Transhipment 1', kind: 'Sea Port' },
  { key: 'transhipment2', label: 'Transhipment 2', kind: 'Sea Port' },
  { key: 'transhipment3', label: 'Transhipment 3', kind: 'Sea Port' },
  { key: 'portOfDestination', label: 'Port of Destination', kind: 'Sea Port', required: true },
  { key: 'inlandTo', label: 'Inland To', kind: 'ICD' },
];

export const STATUS_BADGE = { Pending: 'warning', Done: 'success', Cancelled: 'danger' };

/** Today as YYYY-MM-DD where the branch is (India / UAE time); the computer's own date before a branch is open. */
export function todayISO() {
  const inBranch = todayIn();
  if (inBranch) return inBranch;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** YYYY-MM-DD + n days → YYYY-MM-DD (date-only arithmetic, no time-zone drift). */
export function addDays(iso, n) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Server date (midnight UTC) → YYYY-MM-DD for a date input. */
export const toInputDate = (v) => (v ? String(v).slice(0, 10) : '');

/** YYYY-MM-DD or server date → DD-MM-YYYY, the format used on TransVision. */
export function fmtDate(v) {
  const iso = toInputDate(v);
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}

export const emptyLeg = () => ({ place: '', agent: '' });

export function newBooking() {
  const today = todayISO();
  return {
    bookingNo: '',
    bookingDate: today,
    doValidity: addDays(today, 7),
    salesperson: '',
    rateAgreedBy: '',
    bookingParty: '',
    attention: '',
    exportLineDetention: '',
    importLineDetention: '',
    exportDemurrage: '',
    importDemurrage: '',
    portnetRefNo: '',
    paymode: 'Prepaid',
    detnTariff: '$',
    ...Object.fromEntries(LEGS.map((l) => [l.key, emptyLeg()])),
    deliveryAgent: '',
    refNo: '',
    doNo: '',
    lines: [],
    status: 'Pending',
    statusRemarks: '',
    srrNote: '',
  };
}

/** A new container line, dated like TransVision: booking date + 7, cut-offs at 18:30. */
export function newLine(bookingDate) {
  const d = addDays(bookingDate || todayISO(), 7);
  return {
    vessel: '', voyage: '', gateOfPort: '', lineCode: '', viaNo: '', rotNo: '',
    eta: d, etd: d, ita: d,
    cutOffDate: d, cutOffTime: DEFAULT_CUT_OFF_TIME,
    docCutDate: d, docCutTime: DEFAULT_CUT_OFF_TIME,
    siCutDate: d, siCutTime: DEFAULT_CUT_OFF_TIME,
    loadlistCutDate: d, loadlistCutTime: DEFAULT_CUT_OFF_TIME,
    carrierId: '', carrier: '', quantity: '', size: '20', containerType: '', containerStatus: 'FCL', noOfBl: '',
    currency: '$', freightPerCont: '', weightPerCont: '', salesDiscount: '',
    commodity: 'General', imoClass: '', unNo: '', commodityDescription: '',
    depotId: '', depot: '', saCode: '', shipId: '', scnCode: '', portDoNo: '', shipperName: '',
    feederVessel: '', feederVoyage: '', feederEtd: '', containerLine: BL_PREFIX_LINE, remarks: '',
  };
}

const LINE_DATE_KEYS = ['eta', 'etd', 'ita', 'cutOffDate', 'docCutDate', 'siCutDate', 'loadlistCutDate', 'feederEtd'];
const numOrBlank = (v) => (v === null || v === undefined ? '' : String(v));

/** Booking from the server → form state (ids as strings, dates as YYYY-MM-DD, numbers as text). */
export function bookingToForm(b) {
  const base = newBooking();
  const form = { ...base };
  for (const k of Object.keys(base)) if (b[k] !== undefined && b[k] !== null) form[k] = b[k];
  form.bookingDate = toInputDate(b.bookingDate);
  form.doValidity = toInputDate(b.doValidity);
  for (const k of ['exportLineDetention', 'importLineDetention', 'exportDemurrage', 'importDemurrage']) form[k] = numOrBlank(b[k]);
  for (const k of ['salesperson', 'rateAgreedBy', 'bookingParty', 'deliveryAgent']) form[k] = b[k] ? String(b[k]) : '';
  for (const { key } of LEGS) {
    form[key] = { place: b[key]?.place ? String(b[key].place) : '', agent: b[key]?.agent ? String(b[key].agent) : '' };
  }
  form.refNo = b.refNo || '';
  form.doNo = b.doNo || '';
  form.lines = (b.lines || []).map((l) => {
    const line = {
      ...newLine(),
      ...l,
      vessel: l.vessel ? String(l.vessel) : '',
      carrierId: l.carrierId ? String(l.carrierId) : '',
      depotId: l.depotId ? String(l.depotId) : '',
    };
    for (const k of LINE_DATE_KEYS) line[k] = toInputDate(l[k]);
    for (const k of ['quantity', 'noOfBl', 'freightPerCont', 'weightPerCont', 'salesDiscount']) line[k] = numOrBlank(l[k]);
    return line;
  });
  return form;
}

/** "2 × 20GP, 1 × 40HC" */
export const containerSummary = (lines = []) =>
  lines.map((l) => `${l.quantity} × ${l.size}${l.containerType}`).join(', ');
