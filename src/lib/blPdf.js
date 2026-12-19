// Bill of Lading PDF for FIVEM SHIPPING: the whole BL drawn on plain A4 paper (boxes, logo, text).
// Made in the browser and downloaded straight to the PC; nothing is uploaded or stored.
// The PDF library is loaded only when a user clicks Print, so it does not slow down the first page load.
import http from '@/api/http';
import { fmtDate } from './booking';
import { letterheadCompany } from './croPdf';
import logoUrl from '@/assets/cro-logo.png';

/* =====================================================================================
 * FIXED TEXT – edit only this block to change the words printed on every BL.
 * Company name, address and logo come from the CRO letterhead (src/lib/croPdf.js, src/assets/cro-logo.png).
 * ===================================================================================== */
/** The two lines printed after the description, from the DO: e.g. FREIGHT PREPAID / 14 DAYS FREE TIME AT DESTINATION. */
export const doTermLines = (t) =>
  t ? [`FREIGHT ${String(t.paymode || 'Prepaid').toUpperCase()}`, `${Number(t.freeDays) || 0} DAYS FREE TIME AT DESTINATION`] : [];

export const BL_TEXT = {
  title: 'BILL OF LADING',
  seawayTitle: 'SEAWAY BILL',
  subtitle: 'FOR PORT TO PORT OR COMBINED TRANSPORT SHIPMENT',
  deliveryLabel: 'FOR DELIVERY OF GOODS PLEASE APPLY TO:',
  particulars: 'PARTICULARS FURNISHED BY THE SHIPPER – NOT CHECKED BY THE CARRIER',
  signFor: '', // "For <company>": the branch's company, worked out when printing
  signAs: 'AS CARRIER',
  signLine: 'Authorised Signatory',
  // Short terms printed at the foot of the page.
  terms:
    'RECEIVED by the Carrier the goods described above in apparent good order and condition, unless otherwise stated, ' +
    'to be carried to the place of delivery subject to the terms and conditions of the Carrier. Weight, measure, marks, ' +
    'numbers, quality, contents and value are as declared by the Shipper and are not checked by the Carrier. ' +
    'One original Bill of Lading, duly endorsed, must be given up in exchange for the goods or a delivery order. ' +
    'In witness whereof the number of original Bills of Lading stated above have been signed, one of which being ' +
    'accomplished, the others to stand void.',
};

const TYPE_NOTE = { DRAFT: 'DRAFT – NOT VALID FOR SHIPMENT', RFS: 'RECEIVED FOR SHIPMENT', SOB: 'SHIPPED ON BOARD' };

/* =====================================================================================
 * Drawing helpers (points; A4 is 595 × 842)
 * ===================================================================================== */
const L = 24;
const R = 571;
const W = R - L;
const GREY = [105, 105, 105];
const BLACK = [0, 0, 0];
const up = (v) => String(v ?? '').trim().toUpperCase();

function label(doc, s, x, y) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.setTextColor(...GREY);
  doc.text(s, x + 3, y + 8);
  doc.setTextColor(...BLACK);
}

/** Writes text wrapped to width w, at most maxLines lines (the last one ends in "..." if cut). Returns the lines used. */
function block(doc, value, x, y, w, size, maxLines, style = 'normal') {
  const s = String(value ?? '').trim();
  if (!s) return 0;
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  let lines = doc.splitTextToSize(s, w);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > 1 && doc.getTextWidth(`${last}...`) > w) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}...`;
  }
  doc.text(lines, x, y, { lineHeightFactor: 1.18 });
  return lines.length;
}

/** A labelled box: border, small grey label, then the value. */
function cell(doc, x, y, w, h, title, value, { size = 8.5, style = 'normal', lines } = {}) {
  doc.rect(x, y, w, h);
  label(doc, title, x, y);
  const max = lines || Math.max(Math.floor((h - 14) / (size * 1.18)), 1);
  block(doc, value, x + 4, y + 18, w - 8, size, max, style);
}

async function loadLogo() {
  try {
    const res = await fetch(logoUrl);
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null; // a BL without the logo is better than no BL
  }
}

function watermark(doc, s) {
  doc.saveGraphicsState?.();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(120);
  doc.setTextColor(232, 232, 232);
  doc.text(s, 297, 520, { angle: 35, align: 'center' });
  doc.setTextColor(...BLACK);
  doc.restoreGraphicsState?.();
}

function stamp(doc, s, x, y) {
  doc.setDrawColor(190, 30, 30);
  doc.setTextColor(190, 30, 30);
  doc.setLineWidth(1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  const w = doc.getTextWidth(s) + 16;
  doc.rect(x - w / 2, y - 16, w, 23);
  doc.text(s, x, y, { align: 'center' });
  doc.setDrawColor(...BLACK);
  doc.setTextColor(...BLACK);
  doc.setLineWidth(0.6);
}

/** "2 × 20GP, 1 × 40HC" */
function sizeSummary(containers) {
  const n = {};
  for (const c of containers) n[`${c.size}${c.containerType}`] = (n[`${c.size}${c.containerType}`] || 0) + 1;
  return Object.entries(n).map(([k, v]) => `${v} X ${k}`).join(', ');
}

const kgs = (v) => (v == null || v === '' ? '' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
/* =====================================================================================
 * Page 1: the BL
 * ===================================================================================== */
const CARGO_TOP = 384;
const CARGO_BOTTOM = 660;
// Columns of the container strip at the foot of the cargo area: [heading, width]
const STRIP = [
  ['CONTAINER NO.', 82], ['SIZE/TYPE', 52], ['STATUS', 40], ['AGENT SEAL', 88], ['CUSTOMS SEAL', 88],
  ['PACKAGES', 60], ['NET KGS', 68], ['GROSS KGS', W - 82 - 52 - 40 - 88 - 88 - 60 - 68],
];
const STRIP_ROW = 9.5;
const STRIP_MAX = 7; // more containers than this go on the attached container sheet

function drawBl(doc, bl, logo) {
  const seaway = bl.blStatus === 'Seaway';
  if (bl.blType === 'DRAFT') watermark(doc, 'DRAFT');
  doc.setLineWidth(0.6);
  doc.setDrawColor(...BLACK);
  doc.rect(L, 24, W, 794);

  // Left: parties
  cell(doc, L, 24, 276, 80, 'SHIPPER', [up(bl.shipper), bl.shipperAddress].filter(Boolean).join('\n'), { size: 8.2 });
  cell(doc, L, 104, 276, 80, seaway ? 'CONSIGNEE' : 'CONSIGNEE (OR ORDER)', [up(bl.consignee), bl.consigneeAddress, bl.consigneeEmail].filter(Boolean).join('\n'), { size: 8.2 });
  cell(doc, L, 184, 276, 80, 'NOTIFY PARTY', [bl.notify, bl.notifyEmail].filter(Boolean).join('\n'), { size: 8.2 });

  // Right: title, numbers, letterhead, delivery agent
  const RX = L + 276;
  const RW = W - 276;
  doc.rect(RX, 24, RW, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(seaway ? BL_TEXT.seawayTitle : BL_TEXT.title, RX + RW / 2, 44, { align: 'center' });
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.text(seaway ? 'NON-NEGOTIABLE' : BL_TEXT.subtitle, RX + RW / 2, 57, { align: 'center' });

  cell(doc, RX, 64, RW / 2, 40, 'B/L NO.', bl.blNo, { size: 10, style: 'bold', lines: 1 });
  cell(doc, RX + RW / 2, 64, RW / 2, 40, 'BOOKING NO. / ACT B/L NO.', [bl.booking?.bookingNo, bl.actBlNo].filter(Boolean).join('  /  '), { size: 8.5, style: 'bold', lines: 2 });

  doc.rect(RX, 104, RW, 100);
  if (logo) doc.addImage(logo, 'PNG', RX + 8, 114, 54, 54);
  const company = LETTERHEAD;
  block(doc, company.name, RX + 70, 122, RW - 78, 9.5, 2, 'bold');
  block(doc, company.addressLines.join(' '), RX + 70, 146, RW - 78, 6.4, 7);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(TYPE_NOTE[bl.blType] || '', RX + 8, 196);

  cell(doc, RX, 204, RW, 60, BL_TEXT.deliveryLabel, up(bl.booking?.deliveryAgent?.agentName), { size: 8.5, style: 'bold' });

  // Route
  const C3 = W / 3;
  cell(doc, L, 264, C3, 40, 'MODE / MEANS OF TRANSPORT', up(bl.modeOfTransport), { lines: 2 });
  cell(doc, L + C3, 264, C3, 40, 'PLACE OF ACCEPTANCE', up(bl.placeOfAcceptance), { lines: 2 });
  cell(doc, L + 2 * C3, 264, C3, 40, 'PORT OF LOADING', up(bl.portOfLoading), { lines: 2 });
  cell(doc, L, 304, C3, 40, 'VESSEL & VOYAGE', up(bl.vesselVoyage), { lines: 2, style: 'bold' });
  cell(doc, L + C3, 304, C3, 40, 'PLACE OF DISCHARGE', up(bl.placeOfDischarge), { lines: 2 });
  cell(doc, L + 2 * C3, 304, C3, 40, 'PORT OF DELIVERY', up(bl.portOfDelivery), { lines: 2 });
  doc.rect(L, 344, W, 22);
  label(doc, 'ROUTE / PLACE OF TRANSHIPMENT', L, 344);
  block(doc, up(bl.route) || '—', L + 3, 361, W - 8, 8, 1);

  // Cargo: marks, packages, description, weights; then a strip listing the containers.
  const containers = bl.containers || [];
  const onSheet = containers.length > STRIP_MAX;
  const stripH = onSheet ? 20 : 14 + Math.max(containers.length, 1) * STRIP_ROW + 4;
  const stripTop = CARGO_BOTTOM - stripH;

  const COLS = [
    ['MARKS & NUMBERS', 110],
    ['NO. OF PACKAGES', 82],
    ['DESCRIPTION OF GOODS', 215],
    ['GROSS WEIGHT', 70],
    ['MEASUREMENT', W - 110 - 82 - 215 - 70],
  ];
  let x = L;
  doc.setFillColor(235, 235, 235);
  doc.rect(L, 366, W, 18, 'FD');
  const xs = [];
  for (const [t, w] of COLS) {
    xs.push(x);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.text(t, x + 3, 377);
    x += w;
  }
  doc.rect(L, CARGO_TOP, W, CARGO_BOTTOM - CARGO_TOP);
  xs.slice(1).forEach((cx) => doc.line(cx, 366, cx, stripTop));
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6);
  doc.setTextColor(...GREY);
  doc.text(BL_TEXT.particulars, L + W / 2, CARGO_TOP + 8, { align: 'center' });
  doc.setTextColor(...BLACK);

  const bodyY = CARGO_TOP + 20;
  const fits = (size) => Math.max(Math.floor((stripTop - bodyY - 4) / (size * 1.18)), 1);
  block(doc, bl.marksNos, xs[0] + 4, bodyY, COLS[0][1] - 8, 7.5, fits(7.5));
  block(doc, up(bl.packages), xs[1] + 4, bodyY, COLS[1][1] - 8, 8, fits(8), 'bold');
  // Description, then the DO's freight term and free days (room is kept for them so they are never cut).
  const terms = doTermLines(bl.doTerms);
  const used = block(doc, bl.descriptionOfGoods, xs[2] + 4, bodyY, COLS[2][1] - 8, 7.8, Math.max(fits(7.8) - terms.length - 1, 1));
  block(doc, terms.join('\n'), xs[2] + 4, bodyY + (used ? used + 1 : 0) * 7.8 * 1.18, COLS[2][1] - 8, 7.8, terms.length, 'bold');
  block(doc, [up(bl.grossWeight), bl.netWeight && `NET: ${up(bl.netWeight)}`].filter(Boolean).join('\n'), xs[3] + 4, bodyY, COLS[3][1] - 8, 7.8, 6, 'bold');
  block(doc, up(bl.measurement), xs[4] + 4, bodyY, COLS[4][1] - 8, 7.8, 6, 'bold');

  // Container strip
  doc.line(L, stripTop, R, stripTop);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(...GREY);
  let hx = L;
  if (!onSheet) {
    for (const [t, w] of STRIP) {
      doc.text(t, hx + 4, stripTop + 9);
      hx += w;
    }
  }
  doc.setTextColor(...BLACK);
  doc.setFontSize(7.2);
  if (onSheet) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${containers.length} CONTAINERS – AS PER ATTACHED CONTAINER SHEET`, L + 4, stripTop + 12);
  } else {
    containers.forEach((c, i) => {
      const vals = [c.containerNo, `${c.size}${c.containerType}`, c.cargoStatus, up(c.agentSeal), up(c.customsSeal),
        c.pieces ?? '', kgs(c.netWeight), kgs(c.grossWeight)];
      let cx = L;
            STRIP.forEach(([, w], k) => {
        doc.setFont('helvetica', k === 0 ? 'bold' : 'normal');
        doc.text(doc.splitTextToSize(String(vals[k]), w - 6)[0] || '', cx + 4, stripTop + 14 + 7 + i * STRIP_ROW);
        cx += w;
      });
    });
  }

  if (bl.blStatus === 'Surrender') stamp(doc, 'SURRENDERED', xs[2] + COLS[2][1] / 2, stripTop - 24);
  if (seaway) stamp(doc, 'SEAWAY BILL', xs[2] + COLS[2][1] / 2, stripTop - 24);

  doc.rect(L, CARGO_BOTTOM, W, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`TOTAL CONTAINERS: ${containers.length}${containers.length ? ` (${sizeSummary(containers)})` : ''}`, L + 4, CARGO_BOTTOM + 14);
  if (bl.cargoType) doc.text(`TYPE: ${bl.cargoType}`, R - 4, CARGO_BOTTOM + 14, { align: 'right' });

  // Freight
  const C4 = W / 4;
  const fy = CARGO_BOTTOM + 22;
  cell(doc, L, fy, C4, 36, 'FREIGHT AMOUNT', up(bl.freightAmount), { lines: 2 });
  cell(doc, L + C4, fy, C4, 36, 'FREIGHT PAYABLE AT', up(bl.freightPayableAt), { lines: 2 });
  cell(doc, L + 2 * C4, fy, C4, 36, 'FREE DAYS AT FPOD', bl.doTerms ? `${Number(bl.doTerms.freeDays) || 0} DAYS` : '', { lines: 2 });
  cell(doc, L + 3 * C4, fy, C4, 36, "NO. OF ORIGINAL B/L'S", bl.noOfOriginals != null ? `${bl.noOfOriginals} (${['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'][bl.noOfOriginals] || ''})` : '', { lines: 1, style: 'bold' });

  // Issue and signature
  const iy = fy + 36;
  cell(doc, L, iy, C4 * 1.25, 56, 'PLACE AND DATE OF ISSUE', [up(bl.placeOfIssue), fmtDate(bl.dateOfIssue)].filter((v) => v && v !== '—').join('\n'), { lines: 3 });
  cell(doc, L + C4 * 1.25, iy, C4 * 0.95, 56, bl.blType === 'RFS' ? 'RECEIVED FOR SHIPMENT ON' : 'SHIPPED ON BOARD DATE', bl.blDate ? fmtDate(bl.blDate) : '', { lines: 1, style: 'bold' });
  const sx = L + C4 * 2.2;
  doc.rect(sx, iy, R - sx, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(BL_TEXT.signFor || `For ${LETTERHEAD.name}`, sx + (R - sx) / 2, iy + 12, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(`${BL_TEXT.signLine}  ·  ${BL_TEXT.signAs}`, sx + (R - sx) / 2, iy + 50, { align: 'center' });

  // Terms
  const ty = iy + 56;
  doc.rect(L, ty, W, 818 - ty);
  doc.setTextColor(...GREY);
  block(doc, BL_TEXT.terms, L + 4, ty + 10, W - 8, 6, 8);
  doc.setTextColor(...BLACK);

  return onSheet;
}

/* =====================================================================================
 * Page 2 (only when needed): the container sheet
 * ===================================================================================== */
function drawSheet(doc, bl) {
  const heads = [
    ['#', 22], ['CONTAINER NO', 78], ['SIZE/TYPE', 50], ['STATUS', 38], ['AGENT SEAL', 74], ['CUSTOMS SEAL', 74],
    ['PKGS', 40], ['TARE KGS', 56], ['NET KGS', 56], ['GROSS KGS', W - 22 - 78 - 50 - 38 - 74 - 74 - 40 - 56 - 56],
  ];
  const rowH = 16;
  let y = 0;
  const header = () => {
    if (bl.blType === 'DRAFT') watermark(doc, 'DRAFT');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('CONTAINER SHEET', L, 44);
    doc.setFontSize(8.5);
    doc.text(`ATTACHED TO B/L NO. ${bl.blNo}`, R, 44, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(`${up(bl.vesselVoyage)}   ·   ${up(bl.portOfLoading)} TO ${up(bl.portOfDelivery || bl.placeOfDischarge)}`, L, 58);
    y = 70;
    doc.setFillColor(235, 235, 235);
    doc.rect(L, y, W, rowH, 'FD');
    let x = L;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    for (const [t, w] of heads) {
      doc.text(t, x + 3, y + 10.5);
      x += w;
    }
    y += rowH;
  };
  header();
  const totals = { pieces: 0, tare: 0, net: 0, gross: 0 };
  (bl.containers || []).forEach((c, i) => {
    if (y + rowH > 800) {
      doc.addPage();
      header();
    }
    totals.pieces += Number(c.pieces) || 0;
    totals.tare += Number(c.tareWeight) || 0;
    totals.net += Number(c.netWeight) || 0;
    totals.gross += Number(c.grossWeight) || 0;
    const vals = [i + 1, c.containerNo, `${c.size}${c.containerType}`, c.cargoStatus, up(c.agentSeal), up(c.customsSeal),
      c.pieces ?? '', kgs(c.tareWeight), kgs(c.netWeight), kgs(c.grossWeight)];
    let x = L;
    doc.rect(L, y, W, rowH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    heads.forEach(([, w], k) => {
      doc.text(doc.splitTextToSize(String(vals[k]), w - 6)[0] || '', x + 3, y + 11);
      x += w;
    });
    y += rowH;
  });
  if (y + rowH > 800) {
    doc.addPage();
    header();
  }
  doc.setFillColor(245, 245, 245);
  doc.rect(L, y, W, rowH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  const at = (k) => L + heads.slice(0, k).reduce((s, [, w]) => s + w, 0) + 3;
  doc.text(`TOTAL ${bl.containers.length} CONTAINER(S)`, at(1), y + 11);
  doc.text(String(totals.pieces || ''), at(6), y + 11);
  doc.text(kgs(totals.tare), at(7), y + 11);
  doc.text(kgs(totals.net), at(8), y + 11);
  doc.text(kgs(totals.gross), at(9), y + 11);
}

/** The company printed at the top and in "For …": the branch being worked in, or the exporting branch for an import BL. */
let LETTERHEAD = null;

/**
 * Builds the BL PDF for one BL (as GET /api/bl/:id returns it). Returns the jsPDF document.
 * opts.company: the issuing branch's company (Import BLs); left out = the branch being worked in.
 */
export async function buildBlPdf(bl, opts = {}) {
  LETTERHEAD = 'company' in opts ? letterheadCompany(opts.company) : letterheadCompany();
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.setProperties({ title: `Bill of Lading ${bl.blNo}` });
  const needsSheet = drawBl(doc, bl, logo);
  if (needsSheet) {
    doc.addPage();
    drawSheet(doc, bl);
  }
  return doc;
}

/** Fetches a switch BL and downloads its PDF (same layout as a normal BL), e.g. "FVM-SW-JEA-1226-0001 BL.pdf". */
export async function downloadSwitchBlPdf(id) {
  const { data } = await http.get(`/switch-bl/${id}`);
  const doc = await buildBlPdf(data);
  doc.save(`${data.blNo.replace(/\//g, '-')}${data.blType === 'DRAFT' ? ' DRAFT' : ''} BL.pdf`);
}

/** Fetches a BL and downloads its PDF, e.g. "FVM-NSA-1226-0001 BL.pdf". */
export async function downloadBlPdf(id) {
  const { data } = await http.get(`/bl/${id}`);
  const doc = await buildBlPdf(data);
  doc.save(`${data.blNo.replace(/\//g, '-')}${data.blType === 'DRAFT' ? ' DRAFT' : ''} BL.pdf`);
}
