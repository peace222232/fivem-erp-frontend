// Cargo Arrival Notice PDF: drawn on plain A4 in the browser, on the letterhead of the branch receiving the cargo.
// The PDF library is loaded only when a user clicks Print.
import http from '@/api/http';
import { fmtDate } from './booking';
import { letterheadCompany } from './croPdf';
import logoUrl from '@/assets/cro-logo.png';

/* =====================================================================================
 * FIXED TEXT – edit only this block to change the words printed on every Cargo Arrival Notice.
 * ===================================================================================== */
export const CAN_TEXT = {
  title: 'CARGO ARRIVAL NOTICE',
  intro:
    'We are pleased to inform you that the cargo described below is arriving / has arrived on the vessel mentioned. ' +
    'Please arrange customs clearance and collect the Delivery Order from our office.',
  notes: [
    'The Delivery Order will be issued on surrender of the original Bill of Lading (or confirmation of a surrendered / seaway BL) and payment of all local charges.',
    'Detention / demurrage will be charged after the free days as per the Bill of Lading.',
    'The ETA is given in good faith and may change without notice. We are not responsible for any delay.',
  ],
  signAs: 'AS AGENT',
  signLine: 'Authorised Signatory',
};

const L = 32;
const R = 563;
const W = R - L;
const GREY = [105, 105, 105];
const BLACK = [0, 0, 0];
const up = (v) => String(v ?? '').trim().toUpperCase();

async function loadLogo() {
  try {
    const res = await fetch(logoUrl);
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/** Text wrapped to width w, at most maxLines (the last ends in "..." if cut). Returns the height used. */
function block(doc, value, x, y, w, size, maxLines, style = 'normal') {
  const s = String(value ?? '').trim();
  if (!s) return 0;
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  let lines = doc.splitTextToSize(s, w);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/.{3}$/, '')}...`;
  }
  doc.text(lines, x, y);
  return lines.length * size * 1.2;
}

/** A labelled box: small grey title, value below. */
function cell(doc, x, y, w, h, title, value, { size = 9, style = 'normal' } = {}) {
  doc.rect(x, y, w, h);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...GREY);
  doc.text(title, x + 4, y + 9);
  doc.setTextColor(...BLACK);
  block(doc, value, x + 4, y + 20, w - 8, size, Math.max(Math.floor((h - 14) / (size * 1.2)), 1), style);
}

/** "VESSEL / VOYAGE" of the BL. */
const vesselText = (bl) => bl.vesselVoyage || '';

/** Builds the CAN for { bl, can, arrival, company } as GET /api/import/can/:from/:id returns it. */
export async function buildCanPdf({ bl, can, arrival, company }) {
  const co = letterheadCompany(company);
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.setProperties({ title: `Cargo Arrival Notice ${bl.blNo}` });
  doc.setLineWidth(0.6);

  // Letterhead.
  let y = 36;
  if (logo) doc.addImage(logo, 'PNG', L, y - 6, 50, 50);
  const tx = logo ? L + 60 : L;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(up(co.name), tx, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  co.addressLines.filter(Boolean).forEach((line, i) => doc.text(String(line), tx, y + 21 + i * 10));
  y = 100;
  doc.line(L, y, R, y);

  // Title and reference box.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(CAN_TEXT.title, L + W / 2, y + 24, { align: 'center' });
  y += 36;
  const half = W / 2;
  const q = half / 2;
  cell(doc, L + half, y, q, 30, 'CAN DATE', fmtDate(can?.canDate), { style: 'bold' });
  cell(doc, L + half + q, y, q, 30, 'ITEM NO', up(can?.itemNo));
  cell(doc, L + half, y + 30, q, 30, 'BL NO', bl.blNo, { style: 'bold' });
  cell(doc, L + half + q, y + 30, q, 30, 'BL DATE', fmtDate(bl.blDate));
  cell(doc, L, y, half, 60, 'TO (CONSIGNEE)', [up(bl.consignee), bl.consigneeAddress].filter(Boolean).join('\n'), { size: 8.5 });
  y += 60;
  cell(doc, L, y, half, 50, 'NOTIFY PARTY', bl.notify, { size: 8 });
  cell(doc, L + half, y, half, 50, 'SHIPPER', [up(bl.shipper), bl.shipperAddress].filter(Boolean).join('\n'), { size: 8 });
  y += 58;

  // Intro.
  doc.setTextColor(...BLACK);
  y += block(doc, CAN_TEXT.intro, L, y + 8, W, 8.5, 3) + 6;

  // Voyage details.
  const third = W / 3;
  cell(doc, L, y, third, 30, 'VESSEL / VOYAGE', up(vesselText(bl)), { style: 'bold' });
  cell(doc, L + third, y, third, 30, 'ETA', fmtDate(can?.eta));
  cell(doc, L + 2 * third, y, third, 30, 'ARRIVAL DATE', arrival?.arrivalDate ? fmtDate(arrival.arrivalDate) : '');
  y += 30;
  cell(doc, L, y, third, 30, 'PORT OF LOADING', up(bl.portOfLoading));
  cell(doc, L + third, y, third, 30, 'PLACE OF DISCHARGE', up(bl.placeOfDischarge));
  cell(doc, L + 2 * third, y, third, 30, 'PORT OF DELIVERY', up(bl.portOfDelivery));
  y += 30;
  cell(doc, L, y, third, 30, 'IGM / MRN NO', up(arrival?.igmNo));
  cell(doc, L + third, y, third, 30, 'IGM DATE', arrival?.igmDate ? fmtDate(arrival.igmDate) : '');
  cell(doc, L + 2 * third, y, third, 30, 'PACKAGES / GROSS WEIGHT', [bl.packages, bl.grossWeight].filter(Boolean).join('  /  '));
  y += 30;

  // Cargo.
  const mw = W * 0.3;
  cell(doc, L, y, mw, 110, 'MARKS & NOS', bl.marksNos, { size: 8 });
  cell(doc, L + mw, y, W - mw, 110, 'DESCRIPTION OF GOODS', bl.descriptionOfGoods, { size: 8 });
  y += 118;

  // Containers.
  const COLS = [
    ['CONTAINER NO', 92, (c) => c.containerNo],
    ['SIZE', 34, (c) => c.size],
    ['TYPE', 34, (c) => c.containerType],
    ['AGENT SEAL', 82, (c) => c.agentSeal],
    ['CUSTOMS SEAL', 82, (c) => c.customsSeal],
    ['PIECES', 48, (c) => (c.pieces == null ? '' : String(c.pieces))],
    ['STATUS', 44, (c) => c.cargoStatus],
    ['GROSS WT (KGS)', W - 416, (c) => (c.grossWeight == null ? '' : Number(c.grossWeight).toFixed(3))],
  ];
  const rowH = 14;
  const drawHead = () => {
    let x = L;
    doc.setFillColor(225, 225, 225);
    doc.rect(L, y, W, rowH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    for (const [t, w] of COLS) {
      doc.text(t, x + 3, y + 9.5);
      x += w;
    }
    y += rowH;
  };
  drawHead();
  doc.setFont('helvetica', 'normal');
  for (const c of bl.containers || []) {
    if (y > 760) {
      doc.addPage();
      y = 40;
      drawHead();
      doc.setFont('helvetica', 'normal');
    }
    let x = L;
    doc.rect(L, y, W, rowH);
    doc.setFontSize(8);
    for (const [, w, get] of COLS) {
      doc.text(String(get(c) ?? ''), x + 3, y + 10, { maxWidth: w - 5 });
      x += w;
    }
    y += rowH;
  }
  doc.setFontSize(8);
  doc.text(`Total: ${(bl.containers || []).length} container(s)`, L, y + 11);
  y += 22;

  // Notes and signature.
  if (y > 700) {
    doc.addPage();
    y = 40;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('NOTE:', L, y + 8);
  y += 12;
  for (const [i, n] of CAN_TEXT.notes.entries()) y += block(doc, `${i + 1}. ${n}`, L, y + 8, W * 0.62, 7.5, 3) + 2;
  const sy = Math.max(y + 10, 740);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`For ${up(co.name)}`, R, sy - 40, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(CAN_TEXT.signAs, R, sy - 28, { align: 'right' });
  doc.line(R - 150, sy, R, sy);
  doc.text(CAN_TEXT.signLine, R, sy + 11, { align: 'right' });
  return doc;
}

/** Fetches the CAN of an import BL and downloads it, e.g. "CAN FVM-NSA-1226-0001.pdf". */
export async function downloadCanPdf(from, id) {
  const { data } = await http.get(`/import/can/${from}/${id}`);
  if (!data.can) throw new Error('Save the Cargo Arrival Notice first');
  const doc = await buildCanPdf(data);
  doc.save(`CAN ${data.bl.blNo.replace(/\//g, '-')}.pdf`);
}
