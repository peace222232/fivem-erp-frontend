// Export invoice helpers: the same line maths as the server (for the Edit window preview), money format,
// amount in words, and the company details printed on the invoice.

import { branchCurrencyCode } from './branch';

export const INVOICE_BASE = '/bill-process/export-invoice';

/* =====================================================================================
 * COMPANY DETAILS ON THE INVOICE
 * Name, address, PAN and GSTIN come from the CRO/BL letterhead (src/lib/croPdf.js, CRO_COMPANY).
 * ===================================================================================== */
export const INVOICE_COMPANY = {
  state: 'MAHARASHTRA',
  stateCode: '27',
  jurisdiction: 'Mumbai',
};

export const INVOICE_BANK = {
  bankName: 'ICICI BANK',
  branch: 'CHEMBUR BRANCH',
  accountNo: '109805003079',
  ifsc: 'ICIC0001098',
};

/** Dubai's terms: no TDS, Dubai jurisdiction. */
export const vatInvoiceTerms = (companyName) => [
  `Payment should be in favour of ${companyName.replace(/\.$/, '')}. Any discrepancies in the above invoice should be brought to our notice within 3 days of receipt of the invoice, if not the same is deemed to be accepted. Subject to Dubai Jurisdiction only.`,
];

export const invoiceTerms = (companyName) => [
  `Payment should be in favour of ${companyName.replace(/\.$/, '')}. Any discrepancies in the above invoice should be brought to our notice within 3 days of receipt of the invoice, if not the same is deemed to be accepted. Subject to ${INVOICE_COMPANY.jurisdiction} Jurisdiction only. Interest @ 18% will be charged on payments received after the credit period.`,
  '• TDS shall be deducted, wherever applicable, as per the provisions of the Income Tax Act, 1961.',
];

/* ---------- maths (same as server/utils/invoiceMath.js) ---------- */

export function round2(n) {
  const x = Number(n) || 0;
  const sign = x < 0 ? -1 : 1;
  return (sign * Math.round(Number(`${Math.abs(x).toFixed(10)}e2`))) / 100;
}

export function calcLine(line, gstType) {
  const l = { ...line };
  const fx = l.currency === '$' ? Number(l.exRate) || 0 : 1;
  l.amount = round2((Number(l.rate) || 0) * (Number(l.qty) || 0) * fx);
  const pct = Number(l.gstPercent) || 0;
  Object.assign(l, { cgstPercent: 0, cgstAmount: 0, sgstPercent: 0, sgstAmount: 0, igstPercent: 0, igstAmount: 0 });
  if (gstType === 'VAT') {
    // Dubai: one VAT amount per line, not split.
    l.gstAmount = l.gstManual ? round2(l.gstAmount) : round2((l.amount * pct) / 100);
  } else if (gstType === 'IGST') {
    l.gstAmount = l.gstManual ? round2(l.gstAmount) : round2((l.amount * pct) / 100);
    l.igstPercent = pct;
    l.igstAmount = l.gstAmount;
  } else {
    const half = l.gstManual ? round2(l.gstAmount / 2) : round2((l.amount * pct) / 200);
    l.cgstPercent = pct / 2;
    l.sgstPercent = pct / 2;
    l.cgstAmount = half;
    l.sgstAmount = l.gstManual ? round2(l.gstAmount - half) : half;
    l.gstAmount = round2(l.cgstAmount + l.sgstAmount);
  }
  l.total = round2(l.amount + l.gstAmount);
  return l;
}

/** 1234567.5 → "12,34,567.50" in Mumbai (Indian grouping), "1,234,567.50" in Dubai. */
export const fmtMoney = (n, currency = branchCurrencyCode()) =>
  Number(n || 0).toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 2.5 → "2.50", 18 → "18.00" (rates as printed on the sample). */
export const fmtPct = (n) => Number(n || 0).toFixed(2);

/* ---------- amount in words, Indian style ---------- */

const ONES = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN',
  'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];

const twoDigits = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);

function threeDigits(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} HUNDRED` : '', r ? `${h ? 'AND ' : ''}${twoDigits(r)}` : ''].filter(Boolean).join(' ');
}

function wholeWords(n) {
  if (n === 0) return 'ZERO';
  const parts = [];
  const crore = Math.floor(n / 1e7);
  const lakh = Math.floor((n % 1e7) / 1e5);
  const thousand = Math.floor((n % 1e5) / 1e3);
  const rest = n % 1e3;
  if (crore) parts.push(`${crore > 99 ? wholeWords(crore) : twoDigits(crore)} CRORE`);
  if (lakh) parts.push(`${twoDigits(lakh)} LAKH`);
  if (thousand) parts.push(`${twoDigits(thousand)} THOUSAND`);
  if (rest) parts.push(threeDigits(rest));
  return parts.join(' ');
}

/** Millions / thousands (for AED). */
function internationalWords(n) {
  if (n === 0) return 'ZERO';
  const parts = [];
  const billion = Math.floor(n / 1e9);
  const million = Math.floor((n % 1e9) / 1e6);
  const thousand = Math.floor((n % 1e6) / 1e3);
  const rest = n % 1e3;
  if (billion) parts.push(`${threeDigits(billion)} BILLION`);
  if (million) parts.push(`${threeDigits(million)} MILLION`);
  if (thousand) parts.push(`${threeDigits(thousand)} THOUSAND`);
  if (rest) parts.push(threeDigits(rest));
  return parts.join(' ');
}

/** 12345.5 → "UAE DIRHAMS TWELVE THOUSAND THREE HUNDRED AND FORTY FIVE AND FIFTY FILS ONLY" */
export function dirhamsInWords(amount) {
  const n = Math.round(Math.abs(Number(amount) || 0) * 100);
  const dirhams = Math.floor(n / 100);
  const fils = n % 100;
  return `UAE DIRHAMS ${internationalWords(dirhams)}${fils ? ` AND ${twoDigits(fils)} FILS` : ''} ONLY`;
}

/** The amount in words in the branch's currency. */
export const amountInWords = (amount, currency = branchCurrencyCode()) => (currency === 'AED' ? dirhamsInWords(amount) : rupeesInWords(amount));

/** 368136 → "RUPEES THREE LAKH SIXTY EIGHT THOUSAND ONE HUNDRED AND THIRTY SIX ONLY" */
export function rupeesInWords(amount) {
  const n = Math.round(Math.abs(Number(amount) || 0) * 100);
  const rupees = Math.floor(n / 100);
  const paise = n % 100;
  return `RUPEES ${wholeWords(rupees)}${paise ? ` AND ${twoDigits(paise)} PAISE` : ''} ONLY`;
}
