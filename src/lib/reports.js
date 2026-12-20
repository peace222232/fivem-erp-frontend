import { downloadWorkbook } from './excel';
import { fmtDate, todayISO } from './booking';
import { fmtMoney } from './invoice';

// Reports → Income Summary, Booking Report, Inventory Report: shared helpers for the pages, Excel and the PDF.

export const INCOME_KINDS = [
  { value: 'export', label: 'Export Invoice' },
  { value: 'import', label: 'Import Invoice' },
  { value: 'detention', label: 'Detention Invoice' },
  { value: 'switch', label: 'Switch Invoice' },
];

/** First day of this month, as YYYY-MM-DD. */
export const monthStart = (iso) => `${iso.slice(0, 8)}01`;

/** The payment date cell: one date, or every date when an invoice has several payments. */
export const payDateText = (r) => (r.payDates?.length ? r.payDates.map(fmtDate).join(', ') : r.payDate ? fmtDate(r.payDate) : '');

/**
 * Income Summary columns: [key, label, value(row) → text, money?, india-only?]. The same list feeds the table,
 * Excel and the PDF so they always match. Dubai has no TDS.
 */
export const INCOME_COLS = [
  ['branch', 'Br', (r) => r.branch],
  ['bookingNo', 'Booking No', (r) => r.bookingNo],
  ['partyCode', 'Code', (r) => r.partyCode],
  ['partyName', 'Shipper / Party', (r) => r.partyName],
  ['voyage', 'Voy', (r) => r.voyage],
  ['vesselName', 'Vessel', (r) => r.vesselName],
  ['blNo', 'BL No', (r) => r.blNo],
  ['blDate', 'BL Date', (r) => fmtDate(r.blDate)],
  ['invAct', 'Invoice No', (r) => r.invAct],
  ['invoiceDate', 'Invoice Date', (r) => fmtDate(r.invoiceDate)],
  ['total', 'Total Amount', (r) => r.total, true],
  ['payment', 'Payment Amt', (r) => r.payment, true],
  ['tds', 'TDS Amt', (r) => r.tds, true, true],
  ['balance', 'Balance Amt', (r) => r.balance, true],
  ['createdBy', 'Created By', (r) => r.createdBy],
  ['checker', 'Checker', (r) => r.checker],
  ['checkedBy', 'Checked By', (r) => r.checkedBy],
  ['bank', 'Bank', (r) => r.bank],
  ['bankBranch', 'Branch', (r) => r.bankBranch],
  ['payType', 'Pay Type', (r) => r.payType],
  ['chequeNo', 'Cheque No / NEFT', (r) => r.chequeNo],
  ['ourBank', 'Our Bank', (r) => r.ourBank],
  ['payDate', 'Payment Date', payDateText],
  ['vocNo', 'Receipt No', (r) => r.vocNo],
  ['credit', 'Credit Status', (r) => r.credit],
  ['creditDate', 'Credit Date', (r) => fmtDate(r.creditDate)],
];
export const incomeCols = (isVat) => INCOME_COLS.filter((c) => !(isVat && c[4]));

const filterLine = (f) =>
  [
    `${f.kindLabel} · by ${f.by === 'pay' ? 'Pay Date' : 'Bill Date'}`,
    `From ${fmtDate(f.from) || '—'} to ${fmtDate(f.to) || '—'}`,
    f.branch ? `Br ${f.branch}` : 'All Br',
  ].join(' · ');

const stamp = () => todayISO().replace(/-/g, '');

export function incomeExcel(data, f, isVat) {
  const cols = incomeCols(isVat);
  const rows = [
    [`Income Summary – ${data.branchName}`],
    [filterLine(f)],
    [],
    cols.map((c) => (c[3] ? `${c[1]} (${data.currency})` : c[1])),
    ...data.rows.map((r) => cols.map((c) => (c[3] ? Number(c[2](r) || 0) : c[2](r) || ''))),
    cols.map((c, i) => (i === 0 ? `Total (${data.totals.invoices} invoices)` : c[3] ? data.totals[c[0]] : '')),
  ];
  return downloadWorkbook(`income-summary-${f.kind}-${stamp()}.xlsx`, [
    { name: 'Income Summary', rows, widths: cols.map((c) => (c[0] === 'partyName' || c[0] === 'ourBank' ? 30 : Math.max(10, c[1].length + 4))) },
  ]);
}

export function bookingExcel(data, f) {
  const head = ['Line Code', 'Line', 'Location', 'Depot', 'Booking', 'Qty', 'Picked', 'Bal', 'Avail'];
  const rows = [
    [`Booking Report – ${data.branchName}`],
    [`From ${fmtDate(f.from) || '—'} to ${fmtDate(f.to) || '—'} · ${f.lineLabel}`],
    [],
    head,
    ...data.rows.map((r) => [r.lineCode, r.line || (r.qty ? 'No Line' : ''), r.location, r.depot || 'No depot', r.bookings, r.qty, r.picked, r.bal, r.depotId ? r.avail : '']),
    ['Total', '', '', '', data.totals.bookings, data.totals.qty, data.totals.picked, data.totals.bal, ''],
  ];
  return downloadWorkbook(`booking-report-${stamp()}.xlsx`, [{ name: 'Booking Report', rows, widths: [10, 28, 20, 28, 9, 7, 8, 7, 7] }]);
}

export function inventoryExcel(data, f) {
  const head = ['Line', 'Container', 'Size', 'Type', 'ISO', 'Depot', 'Location', 'IN Date', 'Days in Depot'];
  const rows = [
    [`Inventory Report – ${data.branchName}`],
    [`IN Date from ${fmtDate(f.from) || '—'} to ${fmtDate(f.to) || '—'} · ${f.label}`],
    [],
    head,
    ...data.rows.map((r) => [r.line, r.containerNo, r.size, r.containerType, r.iso, r.depot, r.location, fmtDate(r.inDate), r.days ?? '']),
    [],
    ['Total Teus', data.totals.teus, "Total 20'", data.totals.n20, "Total 40'", data.totals.n40, 'Containers', data.totals.containers],
  ];
  return downloadWorkbook(`inventory-report-${stamp()}.xlsx`, [{ name: 'Inventory', rows, widths: [18, 14, 6, 6, 6, 28, 20, 11, 12] }]);
}

/** Income Summary as a landscape A4 table: branch, filters, the main columns and the totals row. */
export async function incomePdf(data, f, isVat) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const L = 24;
  const R = 818;
  const BOTTOM = 570;
  const keys = ['branch', 'partyName', 'vesselName', 'blNo', 'invAct', 'invoiceDate', 'total', 'payment', ...(isVat ? [] : ['tds']), 'balance', 'checker', 'payType', 'payDate', 'credit'];
  const cols = keys.map((k) => INCOME_COLS.find((c) => c[0] === k));
  const weight = { partyName: 3, vesselName: 1.9, blNo: 2.3, invAct: 1.7, payDate: 1.5, credit: 1.6, branch: 0.7, checker: 0.7, payType: 1.1, ...(data.currency === 'IRR' ? { total: 1.8, payment: 1.8, balance: 1.8 } : {}) };
  const SHORT = { invoiceDate: 'Inv Date', total: 'Total', payment: 'Paid', tds: 'TDS', balance: 'Balance', checker: 'Chk', payDate: 'Pay Date', credit: 'Credit' };
  const totalW = cols.reduce((s, c) => s + (weight[c[0]] || 1.3), 0);
  let x = L;
  const pos = cols.map((c) => {
    const w = ((weight[c[0]] || 1.3) / totalW) * (R - L);
    const p = { x, w };
    x += w;
    return p;
  });
  const cellText = (s, w) => {
    let t = String(s ?? '');
    while (t && doc.getTextWidth(t) > w - 6) t = t.slice(0, -1);
    return t;
  };
  let page = 1;
  const header = () => {
    doc.setFont('helvetica', 'bold').setFontSize(13).text(`Income Summary – ${data.branchName}`, L, 34);
    doc.setFont('helvetica', 'normal').setFontSize(8.5).text(`${filterLine(f)} · amounts in ${data.currency}`, L, 48);
    doc.text(`Printed ${fmtDate(todayISO())} · page ${page}`, R, 34, { align: 'right' });
    doc.setFillColor(40, 40, 40).rect(L, 58, R - L, 16, 'F');
    doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(7.5);
    cols.forEach((c, i) => {
      const label = SHORT[c[0]] || c[1];
      if (c[3]) doc.text(cellText(label, pos[i].w), pos[i].x + pos[i].w - 3, 69, { align: 'right' });
      else doc.text(cellText(label, pos[i].w), pos[i].x + 3, 69);
    });
    doc.setTextColor(0).setFont('helvetica', 'normal');
    return 74;
  };
  const row = (vals, y, bold) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(7.3);
    cols.forEach((c, i) => {
      const v = vals[i];
      if (c[3]) {
        // Money is never cut: a number too wide for its column is set smaller.
        const s = v === '' ? '' : fmtMoney(v, data.currency);
        const need = doc.setFontSize(7.3).getTextWidth(s);
        if (need > pos[i].w - 5) doc.setFontSize((7.3 * (pos[i].w - 5)) / need);
        doc.text(s, pos[i].x + pos[i].w - 3, y + 10, { align: 'right' });
        doc.setFontSize(7.3);
      } else doc.text(cellText(v, pos[i].w), pos[i].x + 3, y + 10);
    });
    doc.setDrawColor(210).line(L, y + 14, R, y + 14);
    return y + 14;
  };
  let y = header();
  for (const r of data.rows) {
    if (y + 14 > BOTTOM) {
      doc.addPage();
      page += 1;
      y = header();
    }
    y = row(cols.map((c) => c[2](r)), y);
  }
  if (y + 16 > BOTTOM) {
    doc.addPage();
    page += 1;
    y = header();
  }
  y = row(cols.map((c, i) => (i === 0 ? '' : c[0] === 'partyName' ? `Total (${data.totals.invoices} invoices)` : c[3] ? data.totals[c[0]] : '')), y, true);
  if (!data.rows.length) doc.setFontSize(9).text('No invoices for these filters.', L, y + 20);
  doc.save(`income-summary-${f.kind}-${stamp()}.pdf`);
}
