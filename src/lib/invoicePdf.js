import http from '@/api/http';
import logoUrl from '@/assets/cro-logo.png';
import { letterheadCompany } from './croPdf';
import { fmtDate } from './booking';
import { INVOICE_BANK, invoiceTerms, vatInvoiceTerms, fmtEx, fmtMoney, fmtPct, amountInWords } from './invoice';

/*
 * Mumbai prints FIVEM India's letterhead, GST columns and ICICI bank; Dubai (VAT invoices) prints the Dubai company
 * from the branch details (placeholders until the real ones are given), one VAT column, AED, and the Dubai bank.
 * Bandar Abbas is the same as Dubai with its own company, IRR and wider money columns. Mundra is the same as Mumbai
 * with its Gujarat address and GSTIN.
 */
let LOCAL = 'INR'; // the invoice's own currency while one invoice is drawn

/** Letterhead and bank of the branch the invoice belongs to. */
function companyFor(inv, branch) {
  const co = branch?.company || null;
  if (!co || co.gstin) {
    const { name, addressLines } = letterheadCompany(co);
    return {
      name,
      addressLines,
      bank: [['BANK NAME', INVOICE_BANK.bankName], ['BRANCH', INVOICE_BANK.branch], ['A/C NO', INVOICE_BANK.accountNo], ['IFSC', INVOICE_BANK.ifsc]],
    };
  }
  return {
    name: co.name,
    addressLines: [co.address, `Tel : ${co.phone}   Email : ${co.email}`, `${co.taxNoLabel || 'TRN'} : ${co.trn}`],
    bank: [['BANK NAME', co.bankName], ['A/C NAME', co.accountName], ['A/C NO', co.accountNo], ['IBAN', co.iban], ['SWIFT', co.swift]],
  };
}

// Tax Invoice PDF, laid out like the sample export invoice the office gave (A4, points).

const L = 36;
const R = 559;
const W = R - L;
const BOTTOM = 806;
const LINE_W = 0.6;

async function loadLogo() {
  try {
    const res = await fetch(logoUrl);
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null; // an invoice without the logo is better than none
  }
}

function font(doc, size, style = 'normal') {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
}

/** Text cut with "..." to fit width w. */
function fit(doc, s, x, y, w, size, style = 'normal', opts) {
  font(doc, size, style);
  let t = String(s ?? '');
  if (doc.getTextWidth(t) > w) {
    while (t.length > 1 && doc.getTextWidth(`${t}...`) > w) t = t.slice(0, -1);
    t = `${t.trimEnd()}...`;
  }
  doc.text(t, x, y, opts);
}

/** Money and the signing company are never cut: they are set smaller until they fit width w. */
function fitNum(doc, s, x, y, w, size, style = 'normal', opts) {
  font(doc, size, style);
  const need = doc.getTextWidth(String(s ?? ''));
  if (need > w) font(doc, Math.max((size * w) / need, 3.5), style);
  doc.text(String(s ?? ''), x, y, opts);
}

/** "LABEL: value" with the label in bold. A value too wide is first set a little smaller (down to 6 pt), then cut. */
function pair(doc, labelText, value, x, y, w, size = 7.6) {
  const need = (sz) => {
    font(doc, sz, 'bold');
    const l = doc.getTextWidth(labelText) + 3;
    font(doc, sz, 'normal');
    return l + doc.getTextWidth(String(value ?? ''));
  };
  while (size > 6 && need(size) > w) size = Math.round((size - 0.2) * 10) / 10;
  font(doc, size, 'bold');
  doc.text(labelText, x, y);
  const lw = doc.getTextWidth(labelText) + 3;
  fit(doc, value, x + lw, y, w - lw, size);
}

/** Wrapped text, at most maxLines lines. */
function wrap(doc, s, x, y, w, size, maxLines, style = 'normal', lh = 1.2) {
  font(doc, size, style);
  let lines = doc.splitTextToSize(String(s ?? ''), w);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > 1 && doc.getTextWidth(`${last}...`) > w) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last.trimEnd()}...`;
  }
  doc.text(lines, x, y, { lineHeightFactor: lh });
  return lines.length;
}

const vline = (doc, x, y1, y2) => doc.line(x, y1, x, y2);
const hline = (doc, y, x1 = L, x2 = R) => doc.line(x1, y, x2, y);

function letterhead(doc, logo, company) {
  let y = 22;
  if (logo) {
    const { width, height } = doc.getImageProperties(logo);
    const k = Math.min(70 / width, 56 / height);
    doc.addImage(logo, 'PNG', L, y, width * k, height * k);
    y += height * k + 6;
  } else {
    y += 10;
  }
  font(doc, 14, 'bold');
  doc.text(company.name, L, y + 10);
  y += 24;
  // The letterhead splits "CIN :" and its number over two lines; print them together.
  const lines = [];
  for (const s of company.addressLines) {
    if (lines.length && /:\s*$/.test(lines[lines.length - 1])) lines[lines.length - 1] = `${lines[lines.length - 1]} ${s}`;
    else lines.push(s);
  }
  lines.forEach((s, i) => fit(doc, s, L, y + i * 9.5, W, 7.6));
  return y + lines.length * 9.5;
}

function headerBox(doc, inv, top) {
  const x1 = L + 170;
  const x2 = L + 320;
  const x3 = L + 425;
  let y = top;
  doc.setLineWidth(LINE_W);

  // IRN / Ack (Indian e-invoice boxes, left empty; not on Dubai invoices)
  if (inv.gstType !== 'VAT') {
    const irnH = 24;
    doc.rect(L, y, W, irnH);
    pair(doc, 'IRN No', '', L + 3, y + 9, x2 - L - 6);
    pair(doc, 'Ack No :', '', x2 + 3, y + 9, R - x2 - 6);
    pair(doc, 'Ack Date :', '', x2 + 3, y + 19, R - x2 - 6);
    y += irnH;
  }

  const rowH = 13;
  const rows = [
    [['BLNO:', inv.blNo, L, x1], ['Vessel & Voy:', `${inv.vesselName}${inv.voyage ? `-${inv.voyage}` : ''}`, x1, x2], ['Invoice No:', inv.invAct, x2, x3], ['Invoice Date :', fmtDate(inv.invoiceDate), x3, R]],
    [['POL:', inv.polName, L, x1], ['Terminal:', inv.terminal, x1, x2], ['No of PKGS:', inv.packages, x2, R]],
    [['POD:', inv.podName, L, x1], ['Wt:', inv.grossWeight, x1, x2], ['S.B. No:', '', x2, x3], ['S.B. Date:', '', x3, R]],
    [['FPOD:', inv.fpodName, L, x1], ['CBM:', inv.measurement, x1, x2], ['EX RATE:', inv.exRate ? String(fmtEx(inv.exRate)) : '', x2, R]],
    [['CARGO:', inv.cargo, L, x1], ['', '', x1, x2], ['Job No:', inv.bookingNo, x2, R]],
  ];
  for (const row of rows) {
    doc.rect(L, y, W, rowH);
    row.forEach(([lab, val, a, b], i) => {
      if (i > 0) vline(doc, a, y, y + rowH);
      if (lab) pair(doc, lab, val, a + 3, y + 9, b - a - 6);
    });
    y += rowH;
  }

  // Container numbers
  const contH = 40;
  doc.rect(L, y, W, contH);
  const list = (inv.containers || []).map((c) => `${c.containerNo} (${c.size} ${c.containerType})`).join(', ');
  font(doc, 7.2, 'bold');
  doc.text('Container Nos :', L + 3, y + 10);
  wrap(doc, list, L + 3 + doc.getTextWidth('Container Nos :') + 3, y + 10, W - 80, 7, 4);
  return y + contH;
}

function partiesBox(doc, inv, top, branch) {
  const xm = L + Math.round(W * 0.57);
  let y = top + 8;
  doc.rect(L, y, W, 13);
  vline(doc, xm, y, y + 13);
  font(doc, 8.5, 'bold');
  doc.text('Billed To Party', (L + xm) / 2, y + 9.5, { align: 'center' });
  doc.text('SHIPPER', (xm + R) / 2, y + 9.5, { align: 'center' });
  y += 13;

  doc.rect(L, y, W, 13);
  vline(doc, xm, y, y + 13);
  fit(doc, inv.partyName, L + 3, y + 9.5, xm - L - 6, 8.5);
  fit(doc, inv.shipper, xm + 3, y + 9.5, R - xm - 6, 8.5);
  y += 13;

  const addrH = 46;
  doc.rect(L, y, W, addrH);
  vline(doc, xm, y, y + addrH);
  wrap(doc, inv.partyAddress, L + 3, y + 9, xm - L - 6, 7.8, 4);
  wrap(doc, inv.shipperAddress, xm + 3, y + 9, R - xm - 6, 7.8, 4);
  y += addrH;

  doc.rect(L, y, W, 13);
  const vat = inv.gstType === 'VAT';
  pair(doc, vat ? `${(branch?.taxNoWord || 'TRN').toUpperCase()} :` : 'GSTIN :', inv.partyGstin, L + 3, y + 9.5, 170, 8);
  pair(doc, vat ? `${(branch?.regionWord || 'Emirate').toUpperCase()} :` : 'STATE :', inv.partyState, L + 185, y + 9.5, xm - L - 188, 8);
  vline(doc, xm, y, y + 13);
  if (!vat) pair(doc, 'CODE :', inv.partyStateCode, xm + 3, y + 9.5, 80, 8);
  return y + 13;
}

/** Column layout of the charges table for CGST + SGST, IGST or (Dubai, Bandar Abbas) VAT invoices. Rials need wider columns. */
function columns(gstType) {
  const igst = gstType === 'IGST';
  const vat = gstType === 'VAT';
  const rial = LOCAL === 'IRR';
  const tax = vat
    ? [{ key: 'gstPercent', head: 'Rate', group: 'VAT', w: 30, pct: true }, { key: 'gstAmount', head: 'Amount', group: 'VAT', w: rial ? 66 : 60 }]
    : igst
    ? [{ key: 'igstPercent', head: 'Rate', group: 'IGST', w: 30, pct: true }, { key: 'igstAmount', head: 'Amount', group: 'IGST', w: 60 }]
    : [
        { key: 'cgstPercent', head: 'Rate', group: 'CGST', w: 26, pct: true },
        { key: 'cgstAmount', head: 'Amount', group: 'CGST', w: 46 },
        { key: 'sgstPercent', head: 'Rate', group: 'SGST', w: 26, pct: true },
        { key: 'sgstAmount', head: 'Amount', group: 'SGST', w: 46 },
      ];
  const fixed = [
    { key: 'sr', head: 'Sr.No.', w: 30 },
    { key: 'description', head: 'Product Description', w: 0, left: true },
    { key: 'sacCode', head: 'SAC CODE', w: 40, left: true },
    { key: 'qty', head: 'Qty', w: 28 },
    { key: 'cur', head: 'Rate', w: 22, left: true, joinNext: true },
    { key: 'rate', head: '', w: rial ? 60 : 44 },
    { key: 'amount', head: 'Taxable Value', w: rial ? 72 : 56 },
  ];
  const cols = [...fixed.filter((c) => !(vat && c.key === 'sacCode')), ...tax, { key: 'total', head: 'Total', w: rial ? 72 : 55 }];
  cols[1].w = W - cols.reduce((s, c) => s + c.w, 0);
  let x = L;
  for (const c of cols) {
    c.x = x;
    x += c.w;
  }
  return cols;
}

function tableHead(doc, cols, y) {
  const h = 22;
  doc.rect(L, y, W, h);
  font(doc, 7.6, 'bold');
  const groups = new Map();
  cols.forEach((c, i) => {
    if (i > 0 && !cols[i - 1].joinNext) vline(doc, c.x, y + (c.group && groups.has(c.group) ? h / 2 : 0), y + h);
    if (c.group) {
      if (!groups.has(c.group)) groups.set(c.group, { x: c.x, w: 0 });
      groups.get(c.group).w += c.w;
      doc.text(c.head, c.x + c.w / 2, y + h - 4, { align: 'center' });
    } else if (c.head) {
      const w = c.joinNext ? c.w + cols[i + 1].w : c.w;
      const lines = doc.splitTextToSize(c.head, w - 4);
      doc.text(lines, c.x + w / 2, y + (lines.length > 1 ? 9 : 13.5), { align: 'center', lineHeightFactor: 1.1 });
    }
  });
  for (const [name, g] of groups) {
    hline(doc, y + h / 2, g.x, g.x + g.w);
    doc.text(name, g.x + g.w / 2, y + 8, { align: 'center' });
  }
  return y + h;
}

function cellText(line, c, i) {
  switch (c.key) {
    case 'sr':
      return String(i + 1);
    case 'description':
      return line.unit === 'CONT' && line.size ? `${line.description} (${line.size}${line.containerType})` : line.description;
    case 'qty':
      return Number(line.qty).toFixed(2);
    case 'cur':
      return line.currency === '$' ? 'USD' : LOCAL;
    case 'rate':
      return fmtMoney(line.rate, LOCAL === 'IRR' && line.currency === '$' ? 'USD' : LOCAL);
    default:
      if (c.pct) return fmtPct(line[c.key]);
      return c.key === 'sacCode' ? line.sacCode || '' : fmtMoney(line[c.key]);
  }
}

function tableRow(doc, cols, line, i, y, h) {
  cols.forEach((c, k) => {
    if (k > 0 && !cols[k - 1].joinNext) vline(doc, c.x, y, y + h);
    const s = cellText(line, c, i);
    if (c.key === 'description') wrap(doc, s, c.x + 3, y + 9, c.w - 6, 7.4, 2, 'normal', 1.1);
    else if (c.left || c.key === 'sr') fit(doc, s, c.x + 3, y + 9, c.w - 6, 7.4);
    else fitNum(doc, s, c.x + c.w - 3, y + 9, c.w - 6, 7.4, 'normal', { align: 'right' });
  });
}

/** Columns' side lines down an empty stretch of the table. */
function tableFill(doc, cols, y1, y2) {
  if (y2 <= y1) return;
  vline(doc, L, y1, y2);
  vline(doc, R, y1, y2);
  cols.forEach((c, k) => k > 0 && !cols[k - 1].joinNext && vline(doc, c.x, y1, y2));
}

function totalRow(doc, cols, inv, y) {
  const h = 14;
  doc.rect(L, y, W, h);
  font(doc, 8, 'bold');
  doc.text('Total', L + 3, y + 10);
  const sums = { amount: inv.amount, gstAmount: inv.gstAmount, cgstAmount: inv.cgstAmount, sgstAmount: inv.sgstAmount, igstAmount: inv.igstAmount, total: inv.totalAmount };
  for (const c of cols) {
    if (c.key === 'amount' || c.key === 'total' || (c.group && !c.pct)) {
      vline(doc, c.x, y, y + h);
      fitNum(doc, fmtMoney(sums[c.key]), c.x + c.w - 3, y + 10, c.w - 6, 7.6, 'bold', { align: 'right' });
    } else if (c.group && c.pct) vline(doc, c.x, y, y + h);
  }
  return y + h;
}

const SUMMARY_H = 225;

function summary(doc, inv, top, company, branch) {
  const xs = L + 296;
  const xv = R - 75;
  let y = top;
  const igst = inv.gstType === 'IGST';
  const vat = inv.gstType === 'VAT';
  const right = vat
    ? [
        [`TOTAL AMOUNT BEFORE VAT (${LOCAL})`, fmtMoney(inv.amount), true],
        ['Add :VAT', fmtMoney(inv.gstAmount)],
        [`TOTAL AMOUNT AFTER VAT (${LOCAL})`, fmtMoney(inv.actualTotal), true],
      ]
    : [
    ['TOTAL AMOUNT BEFORE TAX', fmtMoney(inv.amount), true],
    ...(igst ? [['Add :IGST', fmtMoney(inv.igstAmount)]] : [['Add :CGST', fmtMoney(inv.cgstAmount)], ['Add :SGST', fmtMoney(inv.sgstAmount)]]),
    ['Tax Amount : GST', fmtMoney(inv.gstAmount)],
    ['Round Off', fmtMoney(inv.roundOff)],
    ['TOTAL AMOUNT AFTER TAX', fmtMoney(inv.actualTotal), true],
    ['GST Payable on Reverse Charge', '-', true],
  ];
  const rowH = 13;
  // The terms decide the height when they need more room than the totals.
  font(doc, 7.2);
  const terms = (vat ? vatInvoiceTerms(company.name, branch?.name) : invoiceTerms(company.name, branch?.name)).map((t) => doc.splitTextToSize(t, xs - L - 6));
  const termsH = 59 + terms.reduce((h, t) => h + t.length * 9 + 1, 0);
  const blockH = Math.max(right.length * rowH + 14, termsH);
  doc.rect(L, y, W, blockH);
  vline(doc, xs, y, y + blockH);
  right.forEach(([a, b, bold], i) => {
    const yy = y + i * rowH;
    if (i > 0) hline(doc, yy, xs, R);
    vline(doc, xv, yy, yy + rowH);
    fit(doc, a, xs + 3, yy + 9.5, xv - xs - 6, 7.6, bold ? 'bold' : 'normal');
    fitNum(doc, b, R - 3, yy + 9.5, R - xv - 6, 7.6, bold ? 'bold' : 'normal', { align: 'right' });
  });
  hline(doc, y + right.length * rowH, xs, R);
  fit(doc, 'Certified that the particulars given above are true and correct', (xs + R) / 2, y + blockH - 4, R - xs - 6, 7, 'normal', { align: 'center' });

  // Left: total before tax, amount in words, terms
  font(doc, 8.5, 'bold');
  doc.text(vat ? 'TOTAL AMOUNT IN WORDS' : 'TOTAL AMOUNT BEFORE TAX', (L + xs) / 2, y + 10, { align: 'center' });
  // Long amounts (billions of rials) take three smaller lines instead of being cut.
  const words = amountInWords(inv.actualTotal, LOCAL);
  font(doc, 7.4);
  if (doc.splitTextToSize(words, xs - L - 6).length <= 2) wrap(doc, words, L + 3, y + 22, xs - L - 6, 7.4, 2);
  else wrap(doc, words, L + 3, y + 19, xs - L - 6, 6.2, 3);
  hline(doc, y + 38, L, xs);
  font(doc, 8, 'bold');
  doc.text('Terms and Conditions :', (L + xs) / 2, y + 47, { align: 'center' });
  hline(doc, y + 51, L, xs);
  let ty = y + 59;
  font(doc, 7.2);
  for (const t of terms) {
    doc.text(t, L + 3, ty, { lineHeightFactor: 1.25 });
    ty += t.length * 9 + 1;
  }
  y += blockH;

  // Bank details and signature
  const bankH = 13 + company.bank.length * 12 + 10;
  doc.rect(L, y, W, bankH);
  vline(doc, xs, y, y + bankH);
  font(doc, 8, 'bold');
  doc.text('Bank Details', (L + xs) / 2, y + 10, { align: 'center' });
  hline(doc, y + 13, L, xs);
  company.bank.forEach(([a, b], i) =>
    pair(doc, `${a} :`, b, L + 3, y + 25 + i * 12, xs - L - 6, 7.8)
  );
  font(doc, 8.5, 'bold');
  fitNum(doc, `For, ${company.name}`, (xs + R) / 2, y + 11, R - xs - 8, 8.5, 'bold', { align: 'center' });
  font(doc, 8.5, 'bold');
  doc.text('Authorised Signatory', (xs + R) / 2, y + bankH - 6, { align: 'center' });
  y += bankH;

  font(doc, 7.4);
  doc.text('This is computer generated invoice does not require signature', L, y + 12);
  return y + 14;
}

function drawInvoice(doc, inv, logo, branch) {
  LOCAL = inv.gstType === 'VAT' ? branch?.currency || 'AED' : 'INR';
  const company = companyFor(inv, branch);
  doc.setLineWidth(LINE_W);
  let y = letterhead(doc, logo, company);
  font(doc, 18, 'bold');
  doc.text(inv.docTitle || 'Tax Invoice', (L + R) / 2, y + 16, { align: 'center' });
  y = headerBox(doc, inv, y + 24);
  y = partiesBox(doc, inv, y, branch);
  font(doc, 7.6);

  const cols = columns(inv.gstType);
  y = tableHead(doc, cols, y);
  const rowH = 20;
  const minBody = 110;
  const lines = inv.lines || [];
  let i = 0;
  let bodyTop = y;
  while (i < lines.length) {
    const left = lines.length - i;
    // Room for the rest plus the totals on this page?
    if (y + left * rowH + 14 + SUMMARY_H <= BOTTOM) {
      for (; i < lines.length; i += 1) {
        tableRow(doc, cols, lines[i], i, y, rowH);
        y += rowH;
      }
      break;
    }
    if (y + rowH > BOTTOM - 14) {
      tableFill(doc, cols, bodyTop, y);
      hline(doc, y);
      font(doc, 7);
      doc.text('Continued on the next page', R, y + 9, { align: 'right' });
      doc.addPage();
      doc.setLineWidth(LINE_W);
      y = tableHead(doc, cols, 36);
      bodyTop = y;
      continue;
    }
    tableRow(doc, cols, lines[i], i, y, rowH);
    y += rowH;
    i += 1;
  }
  // Keep a minimum table height, as on the sample, when there is room.
  const target = Math.min(bodyTop + minBody, BOTTOM - 14 - SUMMARY_H);
  if (y < target) y = target;
  tableFill(doc, cols, bodyTop, y);
  y = totalRow(doc, cols, inv, y);
  summary(doc, inv, y, company, branch);

  const pages = doc.getNumberOfPages();
  if (pages > 1) {
    for (let p = 1; p <= pages; p += 1) {
      doc.setPage(p);
      font(doc, 7);
      doc.text(`${inv.invAct} – page ${p} of ${pages}`, R, 830, { align: 'right' });
    }
  }
}

/** branch: the branch details (from useBranch), for Dubai's and Bandar Abbas's letterhead and bank. */
export async function buildInvoicePdf(inv, branch) {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadLogo()]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.setProperties({ title: `${inv.docTitle || 'Tax Invoice'} ${inv.invAct}` });
  drawInvoice(doc, inv, logo, branch);
  return doc;
}

/** Downloads the invoice PDF; the server refuses until the invoice is approved (Checker Y). api: export or import invoices. */
export async function downloadInvoicePdf(id, branch, api = '/export-invoices') {
  const { data } = await http.get(`${api}/${id}/print`);
  const doc = await buildInvoicePdf(data.invoice, branch);
  doc.save(`${data.invoice.invAct} Invoice.pdf`);
}

