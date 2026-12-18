// Import Delivery Order PDF: drawn on plain A4 in the browser, on the letterhead of the branch where the cargo
// arrives. The PDF library is loaded only when a user clicks Print.
import { fmtDate } from './booking';
import { letterheadCompany } from './croPdf';
import logoUrl from '@/assets/cro-logo.png';

/* =====================================================================================
 * FIXED TEXT – edit only this block to change the words printed on every Delivery Order.
 * ===================================================================================== */
export const DO_TEXT = {
  title: 'DELIVERY ORDER',
  intro: 'Please deliver to the party named below, or to their order, the containers / cargo described below, on payment of your charges.',
  notes: [
    'This Delivery Order is valid up to the date shown above. After that, a revalidation is needed.',
    'Empty containers must be returned to the depot named above. Detention will be charged after the free days as per the Bill of Lading.',
    'Containers must be returned clean and in sound condition. Damage found at the depot will be charged to the consignee.',
    'We are not responsible for any loss or damage to the cargo after delivery.',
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
const DESTUFF = { FACTORY: 'FACTORY', DOCK: 'DOCK' };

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

/** Builds the DO from what GET /api/import/dos/:from/:id returns ({ bl, record, arrival, itemNo, company }). */
export async function buildDoPdf({ bl, record: d, arrival, itemNo, company }) {
  const co = letterheadCompany(company);
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.setProperties({ title: `Delivery Order ${d.doNo}` });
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
  const lines = co.addressLines.filter(Boolean).flatMap((line) => doc.splitTextToSize(String(line), R - tx));
  lines.forEach((line, i) => doc.text(line, tx, y + 21 + i * 10));
  // A long letterhead pushes the line down instead of running into it.
  y = Math.max(100, y + 21 + lines.length * 10);
  doc.line(L, y, R, y);

  // Title.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(DO_TEXT.title, L + W / 2, y + 24, { align: 'center' });
  y += 36;

  // To / CHA on the left; DO references on the right.
  const half = W / 2;
  const q = half / 2;
  cell(doc, L + half, y, q, 30, 'DO NO', d.doNo, { style: 'bold', size: 10 });
  cell(doc, L + half + q, y, q, 30, 'DO DATE', fmtDate(d.doDate), { style: 'bold' });
  cell(doc, L + half, y + 30, q, 30, 'VALID TILL', fmtDate(d.validTill), { style: 'bold' });
  cell(doc, L + half + q, y + 30, q, 30, 'PORT DO NO', up(d.portDoNo));
  cell(doc, L + half, y + 60, q, 30, 'CUSTOM REG NO', up(d.customRegNo));
  cell(doc, L + half + q, y + 60, q, 30, 'ITEM NO', up(itemNo));
  cell(doc, L, y, half, 60, 'TO', [up(d.toName), d.toAddress].filter(Boolean).join('\n'), { size: 8.5 });
  cell(doc, L, y + 60, half, 30, 'CHA / CLEARING AGENT', up(d.cha), { size: 8.5 });
  y += 98;

  doc.setTextColor(...BLACK);
  y += block(doc, DO_TEXT.intro, L, y + 8, W, 8.5, 2) + 6;

  // BL and voyage.
  const third = W / 3;
  cell(doc, L, y, third, 30, 'BL NO', bl.blNo, { style: 'bold' });
  cell(doc, L + third, y, third, 30, 'BL DATE', fmtDate(bl.blDate || bl.dateOfIssue));
  cell(doc, L + 2 * third, y, third, 30, 'FROM', up(bl.fromBranch?.name));
  y += 30;
  cell(doc, L, y, third, 30, 'VESSEL / VOYAGE', up(bl.vesselVoyage), { style: 'bold' });
  cell(doc, L + third, y, third, 30, 'ARRIVAL DATE', arrival?.arrivalDate ? fmtDate(arrival.arrivalDate) : '');
  cell(doc, L + 2 * third, y, third, 30, 'IGM / MRN NO & DATE', [up(arrival?.igmNo), arrival?.igmDate ? fmtDate(arrival.igmDate) : ''].filter(Boolean).join('  /  '));
  y += 30;
  cell(doc, L, y, third, 30, 'PLACE OF ACCEPTANCE', up(bl.placeOfAcceptance));
  cell(doc, L + third, y, third, 30, 'PORT OF LOADING', up(bl.portOfLoading));
  cell(doc, L + 2 * third, y, third, 30, 'PLACE OF DISCHARGE', up(bl.placeOfDischarge));
  y += 30;
  cell(doc, L, y, third, 30, 'PORT OF DELIVERY', up(bl.portOfDelivery));
  cell(doc, L + third, y, third, 30, 'PACKAGES', up(bl.packages));
  cell(doc, L + 2 * third, y, third, 30, 'GROSS WEIGHT / MEASUREMENT', [bl.grossWeight, bl.measurement].filter(Boolean).join('  /  '));
  y += 30;
  cell(doc, L, y, half, 46, 'CONSIGNEE (BL)', [up(bl.consignee), bl.consigneeAddress].filter(Boolean).join('\n'), { size: 7.5 });
  cell(doc, L + half, y, half, 46, 'NOTIFY PARTY', bl.notify, { size: 7.5 });
  y += 46;

  // Cargo.
  const mw = W * 0.3;
  cell(doc, L, y, mw, 80, 'MARKS & NOS', bl.marksNos, { size: 7.5 });
  cell(doc, L + mw, y, W - mw, 80, 'DESCRIPTION OF GOODS', bl.descriptionOfGoods, { size: 7.5 });
  y += 80;

  // Delivery: empty return depot, CFS, surveyor, destuff.
  cell(doc, L, y, half, 48, 'EMPTY RETURN DEPOT', [up(d.depotName), d.depotAddress].filter(Boolean).join('\n'), { size: 8, style: 'bold' });
  cell(doc, L + half, y, q, 48, 'CFS NAME', up(d.cfsName), { size: 8 });
  cell(doc, L + half + q, y, q, 24, 'DESTUFF', DESTUFF[d.destuff] || '', { size: 7.5 });
  cell(doc, L + half + q, y + 24, q, 24, 'SURVEYOR', up(d.surveyor), { size: 7.5 });
  y += 56;

  // Containers.
  const COLS = [
    ['CONTAINER NO', 100, (c) => c.containerNo],
    ['SIZE', 40, (c) => c.size],
    ['TYPE', 40, (c) => c.containerType],
    ['AGENT SEAL', 100, (c) => c.agentSeal],
    ['CUSTOMS SEAL', 100, (c) => c.customsSeal],
    ['STATUS', 50, (c) => c.cargoStatus],
    ['GROSS WT (KGS)', W - 430, (c) => (c.grossWeight == null ? '' : Number(c.grossWeight).toFixed(3))],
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
  y += 20;
  if (d.remarks) {
    doc.setFont('helvetica', 'bold');
    doc.text('REMARKS:', L, y + 6);
    y += block(doc, d.remarks, L + 48, y + 6, W - 48, 8, 3) + 4;
  }

  // Notes and signature.
  if (y > 690) {
    doc.addPage();
    y = 40;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('NOTE:', L, y + 8);
  y += 12;
  for (const [i, n] of DO_TEXT.notes.entries()) y += block(doc, `${i + 1}. ${n}`, L, y + 8, W * 0.62, 7.5, 3) + 2;
  const sy = Math.max(y + 10, 760);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`For ${up(co.name)}`, R, sy - 40, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(DO_TEXT.signAs, R, sy - 28, { align: 'right' });
  doc.line(R - 150, sy, R, sy);
  doc.text(DO_TEXT.signLine, R, sy + 11, { align: 'right' });
  return doc;
}
