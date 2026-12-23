// Container Release Order (CRO) PDF for FIVEM SHIPPING, laid out like the sample CRO the layout was copied from.
// Made in the browser and downloaded straight to the PC; nothing is uploaded or stored.
// The PDF library is loaded only when a user clicks PDF, so it does not slow down the first page load.
import http from '@/api/http';
import { fmtDate, todayISO } from './booking';
import { branchCompanyInfo } from './branch';
import logoUrl from '@/assets/cro-logo.png';

/* =====================================================================================
 * LETTERHEAD AND FIXED TEXT
 * To change any company detail, edit only this block (and src/assets/cro-logo.png for the logo).
 * ===================================================================================== */
export const CRO_COMPANY = {
  name: 'FIVEM SHIPPING AGENCY PVT. LTD.',
  addressLines: [
    '7TH FLOOR, SUPREME CULTURAL CENTRE,A- WING,PLOT NO - 71,SECTOR',
    '-23,KHARGHAR ,NAVI MUMBAI-410210',
    'PAN: ATPCS5644M | GSTIN: 27VHTUE5441H1CL | CIN :',
    'D46805MH2018YEW678936',
    'Tel: +919456313452 / 9753257465 | Email: support.sm@fivemindia.com',
  ],
  // Printed after "Line :" on every CRO.
  lineName: 'FIVEM SHIPPING AGENCY PVT. LTD.',
};

/**
 * The letterhead for the branch being worked in: Mumbai prints CRO_COMPANY (FIVEM India); Mundra the same company with
 * its own address and GSTIN; Dubai prints its own
 * company from the branch details (placeholders until the real details are given).
 * Import BLs pass the exporting branch's company instead (null = Mumbai's FIVEM India).
 */
export function letterheadCompany(co = branchCompanyInfo()) {
  if (!co) return CRO_COMPANY;
  if (co.gstin) {
    return {
      name: co.name,
      addressLines: [co.address, `PAN: ${co.pan} | GSTIN: ${co.gstin}`, `CIN : ${co.cin}`, `Tel: ${co.phone} | Email: ${co.email}`],
      lineName: co.name,
    };
  }
  return {
    name: co.name,
    addressLines: [co.address, `${co.taxNoLabel || 'TRN'}: ${co.trn}`, `Tel: ${co.phone} | Email: ${co.email}`],
    lineName: co.name,
  };
}

export const CRO_SURVEYOR = {
  name: 'M/S MERCY LOGISTICS',
  address: '401 E WING, 2ND FLOOR, DAFFODILS BUILDING OPP CRUDE INDIA',
  phone: 'MR RAJ +91 9876546531',
  email: 'raj@mercylogistics.com /mercylogistics@gmail.com / operations@mercylogistics.com',
};

export const CRO_LINE_CODES = [
  ['BMCT', 'FIM'],
  ['NSFT', 'FIM'],
  ['NSICT', 'FIM'],
  ['NSIGT', 'FIM'],
  ['NSDT', 'SBS'],
  ['GTI', 'SBS'],
];

export const CRO_RETURN_NOTE =
  'Return of Containers: Containers to be returned whithin 10 days upon lifting,failing which the detention charges will be levied as under';

// Detention table: [Container Type, Currency, Free Time Days, Slab, 20'ft, 40'ft]
export const CRO_DETENTION = [
  ['Dry Boxes(DV/GP/HD)', 'USD', '10', '11 to 15 Days', '65', '95'],
  ['', '', '', '16 to 20 Days', '100', '125'],
  ['', '', '', 'There After', '125', '200'],
  ['Special Equipment (OT/FR/FB)', 'USD', '0-5', '6 to 10 Days', '100', '200'],
  ['', '', '', '11 to 15 Days', '125', '210'],
  ['', '', '', '15 to 20 Days', '135', '225'],
  ['', '', '', 'There After', '145', '250'],
  ['Refer Unit', 'USD', '0-7', '08 to 10 Days', '100', '200'],
  ['', '', '', '11 to 15 Days', '125', '225'],
  ['', '', '', '15 to 20 Days', '150', '250'],
  ['', '', '', 'There After', '175', '300'],
];

// Page 2. One entry per numbered point. Each string is one printed line, broken where the sample breaks it.
// "indented" lines are printed under the point, a little to the right (point 6).
export const CRO_NOTICE = [
  { lines: [
    'Ensure the empty container received from our yard is in clean and sound condition, Costs for any subsequent rejection will be to your',
    'account.',
  ] },
  { lines: [
    'Please arrange the photographs of the container before suffing & after stuffing, If found any damage in the container at destination we will',
    'not be responsible.',
  ] },
  { lines: [
    'Loaded Containers must be returned in safe and sound condition at our nominated site within stipulated fee time (No.of. Days 5 - 7) failing',
    'which detention charges as par lines tariff will be Recovered.',
  ] },
  { lines: [
    'Any loss or damage to the container while custody of shipper, transporter, forwarder shall be fully indemnified for',
    'repair/replacement/reimbursement as notified by owner/hirer.',
  ] },
  { lines: [
    'Ensure that the cargo weight in the container does not exceed the maximum permissible load ability as stipulated on the CSC plate. In',
    'event the container is over loaded, and gross container weight exceeds permissible limit, all consequent time and charges incurred for',
    'shiiding and cross stuffing will be to account of shipper.',
  ] },
  {
    lines: ['Please note that, we will not be responsible, if containers gated on wrong a/c in port.'],
    indented: [
      'In such case, All charges like shut out, port ground rent & line detention on a/c of shipper.',
      'In such case, NOC to be taken by shipper only from Line, In whose a/c containers are wrongly gated.',
    ],
  },
  { lines: [
    'Please hand over shipping bill in advance before cut-off vessel, Fallure container will be automatically shutout from plan vessel & all',
    'charges shutout, ground rent, line detention on a/c of shipper & forwarder.',
  ] },
  { lines: [
    'Please release B/Ls within 5 days from vessel salling date (For short transit free days are 3) Otherwise late B/L charges will be applicable.',
  ] },
  { lines: ['Vessel Might change due to any uncertainities. So please check before port in the containers.'] },
  { lines: [
    'Vessel Schedules are subject to change without prior notice & We will be not responsible for any terminal & line storage charges, These',
    'charges will be on shipper account',
  ] },
  { lines: [
    'Kindly gate in the containers as per our instruction on vessels in case of congestion and other problems like vessel skips, strike, and',
    'other local problems etc. And in such a cases If the containers gated in on other vessels without our Instructions and if got shut out, all the',
    'related charges shut out and port ground rent detention will be on shipper/forwarder account.',
  ] },
];

export const CRO_SIGN_OFF = { greeting: 'Yours faithfully,', forLine: `For ${CRO_COMPANY.name}`, as: 'AS AGENT' }; // forLine: Mumbai; printing uses letterheadCompany()

/* =====================================================================================
 * BOOKING DATA → CRO FIELDS
 * ===================================================================================== */

const up = (v) => String(v ?? '').trim().toUpperCase();

function cargoType(line) {
  if (line.commodity === 'Hazardous') {
    const bits = [line.imoClass && `CLASS ${line.imoClass}`, line.unNo && `UN ${line.unNo}`].filter(Boolean);
    return bits.length ? `HAZ (${bits.join(' / ')})` : 'HAZ';
  }
  if (line.commodity === 'ODC') return 'ODC';
  return 'NON-HAZ';
}

/**
 * The text printed on one CRO, for one container line of a booking.
 * names: { port, party, person, vessel, depot } — Maps from id to the master record.
 */
export function croFields(b, line, names) {
  const port = (leg) => up(names.port.get(String(b[leg]?.place || ''))?.name);
  const depot = names.depot.get(String(line?.depotId || ''));
  const pod = port('portOfDestination');
  const l = line || {};
  const vessel = up(names.vessel.get(String(l.vessel || ''))?.vesselName);
  return {
    bookingNo: b.bookingNo || '',
    bookingDate: fmtDate(b.bookingDate),
    validityDate: fmtDate(b.doValidity),
    depotName: up(depot?.name || l.depot),
    depotAddress: up(depot?.address),
    containers: line ? `${l.quantity}X${l.size} ${l.containerType}` : '',
    lineName: letterheadCompany().lineName,
    portOfOrigin: port('inlandFrom'),
    bookingParty: up(names.party.get(String(b.bookingParty || ''))?.partyName),
    pol: port('portOfLoading'),
    salesPerson: up(names.person.get(String(b.salesperson || ''))?.name),
    pod,
    vesselVoyage: vessel || l.voyage ? `${vessel} /${up(l.voyage)}` : '',
    fpod: port('inlandTo') || pod,
    eta: fmtDate(l.eta),
    etd: fmtDate(l.etd),
    portCutOff: l.cutOffDate ? `${fmtDate(l.cutOffDate)}${l.cutOffTime ? ` ${l.cutOffTime}` : ''}` : 'TBA',
    commodity: up(l.commodityDescription),
    remarks: up(l.remarks),
    cargoType: line ? cargoType(l) : '',
    cargoWeight: l.weightPerCont != null && l.weightPerCont !== '' ? `${l.weightPerCont} MT` : '',
  };
}

/* =====================================================================================
 * DRAWING (A4, points; y is measured from the top, text y is the baseline)
 * Positions are taken from the sample PDF.
 * ===================================================================================== */

const GREY_1 = [204, 204, 204]; // page 1 bars (80% grey, as in the sample)
const GREY_2 = [211, 211, 211]; // page 2 bar
const BLACK = [0, 0, 0];
const LEFT = 22.88; // outer frame of page 1
const RIGHT = 572.41;
const LINE_W = 0.75;

/** Writes text at (x, y), shrinking it (down to 6.5pt) and then cutting it so it fits in maxW. */
function fitText(doc, value, x, y, maxW, size, style = 'normal') {
  let s = String(value ?? '');
  if (!s) return;
  doc.setFont('helvetica', style);
  let fs = size;
  doc.setFontSize(fs);
  while (doc.getTextWidth(s) > maxW && fs > 6.5) {
    fs -= 0.25;
    doc.setFontSize(fs);
  }
  if (doc.getTextWidth(s) > maxW) {
    while (s.length > 1 && doc.getTextWidth(`${s}...`) > maxW) s = s.slice(0, -1);
    s = `${s.trimEnd()}...`;
  }
  doc.text(s, x, y);
}

function text(doc, s, x, y, size, style = 'normal', opts) {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  doc.text(String(s), x, y, opts);
}

function hline(doc, y, x1, x2) {
  doc.setLineWidth(LINE_W);
  doc.line(x1, y, x2, y);
}

function drawPage1(doc, f, logo) {
  doc.setDrawColor(...BLACK);
  doc.setTextColor(...BLACK);
  doc.setLineWidth(LINE_W);

  // Letterhead
  if (logo) {
    // Fit the logo, keeping its shape, inside a 100 x 75 space and centre it there.
    const { width, height } = doc.getImageProperties(logo);
    const k = Math.min(100 / width, 75 / height);
    const w = width * k;
    const h = height * k;
    doc.addImage(logo, 'PNG', 24.75 + (100 - w) / 2, 19.5 + (75 - h) / 2, w, h);
  }
  const company = letterheadCompany();
  text(doc, company.name, 146.25, 33.4, 16.5, 'bold');
  company.addressLines.forEach((s, i) => fitText(doc, s, 146.25, 50.6 + i * 9.92, RIGHT - 150, 8.2));

  // Title bar
  doc.setFillColor(...GREY_1);
  doc.rect(24.75, 104.25, 545.78, 21.32, 'F');
  hline(doc, 103.9, 24.8, 570.5);
  hline(doc, 125.9, 24.8, 570.5);
  text(doc, 'CONTAINER RELEASE ORDER', 297.6, 120.4, 15, 'bold', { align: 'center' });

  // Booking No / Date / Validity
  [['Booking No', f.bookingNo], ['Booking Date', f.bookingDate], ['Validity Date', f.validityDate]].forEach(([k, v], i) => {
    const y = 145 + i * 11.55;
    text(doc, k, 36, y, 8.2);
    text(doc, ':', 114.5, y, 8.2);
    if (v) text(doc, v, 176.1, y, 8.2, 'bold');
  });

  // To, depot (name, then the address over up to 3 lines)
  text(doc, 'To,', 34.5, 197.2, 8.2, 'bold');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  const addr = f.depotAddress
    ? f.depotAddress.split(/\r?\n/).flatMap((p) => (p.trim() ? doc.splitTextToSize(p.trim(), RIGHT - 45) : []))
    : [];
  [f.depotName, ...addr].filter(Boolean).slice(0, 4)
    .forEach((s, i) => fitText(doc, s, 34.5, 216.6 + i * 9.9, RIGHT - 45, 8.2, 'bold'));

  text(doc, 'Dear Sir,', 34.5, 254.6, 8.2);
  text(doc, 'Kindly arrange to deliver Container :', 34.5, 264.5, 8.2);
  if (f.containers) text(doc, f.containers, 168.4, 264.5, 8.2, 'bold');
  text(doc, 'Please inform us the pick-up dates to enable us to update our records accorndingly', 34.5, 274.5, 8.2);

  // Details grid: horizontal lines only, like the sample; the last row closes on the frame
  const top = 292.5;
  const rowH = 17.735;
  for (let i = 0; i < 10; i += 1) hline(doc, top + i * rowH, 23.2, RIGHT);
  const rows = [
    ['Line', f.lineName, 'PORT OF ORIGIN', f.portOfOrigin],
    ['Booking Party', f.bookingParty, 'POL', f.pol],
    ['Sales Person', f.salesPerson, 'POD', f.pod],
    ["Vessel/ voy's", f.vesselVoyage, 'FPOD', f.fpod],
    ['ETA', f.eta, 'ETD', f.etd],
    ['Port Cutt off', f.portCutOff, 'Commodity', f.commodity],
    ['Remarks', f.remarks],
    ['Cargo Type', f.cargoType],
    ['Cargo Weight', f.cargoWeight],
  ];
  rows.forEach((r, i) => {
    const y = top + i * rowH + 12;
    text(doc, r[0], 28.5, y, 8.2, 'bold');
    text(doc, ':', 108.57, y + 0.27, 9);
    const wide = r.length === 2;
    fitText(doc, r[1], 124.6, y + 0.27, wide ? RIGHT - 128 : 313.6 - 127.6, 9);
    if (!wide) {
      text(doc, r[2], 318.9, y, 8.2, 'bold');
      text(doc, ':', 399, y + 0.27, 9);
      fitText(doc, r[3], 415, y + 0.27, RIGHT - 418, 9);
    }
  });
  const hy = top + 9 * rowH + 12;
  text(doc, 'Humidity', 28.5, hy, 8.2, 'bold');
  text(doc, ':', 108.57, hy + 0.27, 9);
  text(doc, 'Ventilation', 206.89, hy + 0.27, 9, 'bold');
  text(doc, ':', 255.4, hy + 0.27, 9);
  text(doc, 'Temprature', 318.9, hy, 8.2, 'bold');
  text(doc, ':', 399, hy + 0.27, 9);

  // Outer frame of the top part
  doc.setLineWidth(LINE_W);
  doc.rect(LEFT, 11.62, RIGHT - LEFT, 458.22);

  // Surveyor Details
  doc.setFillColor(...GREY_1);
  doc.rect(24, 473.22, 216.64, 15.49, 'F');
  text(doc, 'Surveyor Details', 27.75, 484.27, 9, 'bold');
  text(doc, CRO_SURVEYOR.name, 24, 498.4, 8.2);
  fitText(doc, CRO_SURVEYOR.address, 24, 508.5, 430, 8.2);
  text(doc, 'Phone :', 24, 518.5, 8.2, 'bold');
  fitText(doc, ` ${CRO_SURVEYOR.phone}`, 54.25, 518.5, 400, 8.2);
  text(doc, 'Email :', 24, 528.6, 8.2, 'bold');
  fitText(doc, ` ${CRO_SURVEYOR.email}`, 51.05, 528.6, 405, 8.2);

  // Line Code box
  doc.setFillColor(...GREY_1);
  doc.rect(458.78, 471.72, 112.5, 88.47, 'F');
  doc.rect(459.15, 472.1, 111.75, 16.78);
  text(doc, 'Line Code:', 463.28, 485.3, 8.2, 'bold');
  CRO_LINE_CODES.forEach(([k, v], i) => {
    const y = 498.9 + i * 11.58;
    text(doc, k, 471.5, y, 8.2, 'bold');
    text(doc, ':', 515.8, y, 8.2);
    text(doc, v, 530.6, y, 8.2, 'bold');
  });

  // Return of containers note
  doc.setFillColor(...GREY_1);
  doc.rect(22.5, 566.94, 550.28, 16.03, 'F');
  fitText(doc, CRO_RETURN_NOTE, 22.5, 579.76, 550, 8.2, 'bold');

  // Detention table
  const cols = [22.9, 201.0, 265.6, 363.9, 496.5, 534.5, 572.4];
  const tTop = 591.6;
  const tH = 16.825;
  const all = [['Container Type', 'Currency', 'Free Time Days', 'Slab (After Free Days)', "20'ft", "40'ft"], ...CRO_DETENTION];
  doc.setLineWidth(LINE_W);
  for (let i = 0; i <= all.length; i += 1) hline(doc, tTop + i * tH, cols[0], cols[cols.length - 1]);
  cols.forEach((x) => doc.line(x, tTop, x, tTop + all.length * tH));
  all.forEach((r, i) => {
    const y = tTop + i * tH + 11.5;
    r.forEach((c, j) => c && fitText(doc, c, cols[j] + 5.6, y, cols[j + 1] - cols[j] - 8, 8.2, 'bold'));
  });
}

function drawPage2(doc) {
  doc.setTextColor(...BLACK);
  const x = 41.25;
  const w = 512.78;
  doc.setFillColor(...GREY_2);
  doc.rect(x, 24.75, w, 25.03, 'F');
  doc.setCharSpace(0.375);
  text(doc, 'IMPORTANT NOTICE', 242.14, 42.07, 10.5, 'bold');
  doc.setCharSpace(0);

  const lineH = 16; // between lines of one point
  const pointGap = 19.8; // from the last line of one point to the next point
  let y = 71.6 - pointGap;
  doc.setFontSize(8.2);
  CRO_NOTICE.forEach((point, n) => {
    y += pointGap;
    const num = `${n + 1})`;
    doc.setFont('helvetica', 'bold');
    const nx = x + doc.getTextWidth(num);
    doc.text(num, x, y);
    doc.setFont('helvetica', 'normal');
    point.lines.forEach((s, k) => {
      if (k > 0) y += lineH;
      doc.text(k === 0 ? ` ${s}` : s, k === 0 ? nx : x, y);
    });
    (point.indented || []).forEach((s, k) => {
      y += k === 0 ? 18.3 : 17.5;
      doc.text(s, 54.75, y);
    });
  });

  text(doc, CRO_SIGN_OFF.greeting, x, y + 32.5, 8.2);
  text(doc, `For ${letterheadCompany().name}`, x, y + 53.1, 8.2, 'bold');
  text(doc, CRO_SIGN_OFF.as, x, y + 72.1, 8.2);
}

async function loadLogo() {
  try {
    const res = await fetch(logoUrl);
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null; // a CRO without the logo is better than no CRO
  }
}

/** Builds one PDF with two pages (CRO + Important Notice) for each item in `fields`. Returns the jsPDF document. */
export async function buildCroPdf(fields) {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  fields.forEach((f, i) => {
    if (i > 0) doc.addPage();
    drawPage1(doc, f, logo);
    doc.addPage();
    drawPage2(doc);
  });
  return doc;
}

/* =====================================================================================
 * PDF button: fetch the ticked bookings, then download one file
 * ===================================================================================== */

const byId = (rows) => new Map((rows || []).map((r) => [String(r._id), r]));

/**
 * Downloads one PDF holding a CRO for every container line of each booking in `bookingIds`
 * (in the order given). Returns the number of CROs in the file.
 */
export async function downloadCro(bookingIds) {
  const [{ data: options }, bookings] = await Promise.all([
    http.get('/bookings/options'),
    Promise.all(bookingIds.map((id) => http.get(`/bookings/${id}`).then((r) => r.data))),
  ]);

  const depotIds = [...new Set(bookings.flatMap((b) => (b.lines || []).map((l) => l.depotId).filter(Boolean)).map(String))];
  const depots = await Promise.all(
    depotIds.map((id) => http.get(`/depots/${id}`).then((r) => r.data).catch(() => null))
  );

  const names = {
    port: byId(options.ports),
    party: byId(options.clients),
    person: byId(options.people),
    vessel: byId(options.vessels),
    depot: byId(depots.filter(Boolean)),
  };

  const fields = bookings.flatMap((b) =>
    b.lines?.length ? b.lines.map((l) => croFields(b, l, names)) : [croFields(b, null, names)]
  );
  const doc = await buildCroPdf(fields);

  const numbers = [...new Set(bookings.map((b) => b.bookingNo))];
  const filename = numbers.length === 1 ? `${numbers[0]} CRO.pdf` : `CRO ${fmtDate(todayISO())}.pdf`;
  doc.save(filename);
  // Booking 360's "DO (CRO) issued" step: the server keeps the first download and who did it.
  await http.post('/bookings/cro-issued', { ids: bookingIds }).catch(() => {});
  return fields.length;
}
