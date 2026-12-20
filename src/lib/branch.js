// The branch this browser tab is working in (Mumbai or Dubai). Kept per tab (sessionStorage), so a Dubai tab and
// a Mumbai tab open side by side never mix: every request carries the tab's own branch in the X-Branch header.
export const BRANCH_KEY = 'fivem_branch';

export function storedBranch() {
  try {
    return sessionStorage.getItem(BRANCH_KEY) || '';
  } catch {
    return '';
  }
}

export function storeBranch(code) {
  try {
    if (code) sessionStorage.setItem(BRANCH_KEY, code);
    else sessionStorage.removeItem(BRANCH_KEY);
  } catch {
    /* private mode: the branch is asked again after a reload */
  }
}

/** A number as printed in a currency: two decimals, except whole rials (no decimals). Indian grouping for INR. */
export function plainMoney(n, currency = 'INR') {
  const x = Number(n || 0);
  const dp = currency === 'IRR' && Number.isInteger(x) ? 0 : 2;
  return x.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

/** Money with the branch's currency: ₹1,234.50 (Mumbai), AED 1,234.50 (Dubai) or IRR 1,234,500,000 (Bandar Abbas). */
export function money(n, currency = 'INR') {
  const v = plainMoney(n, currency);
  return currency === 'INR' ? `₹${v}` : `${currency} ${v}`;
}

// The time zone and currency of the branch this tab works in, set when a branch is opened (AuthContext).
let branchZone = '';
let branchCurrency = '';
let branchCompany = null;
export const setBranchInfo = (b) => {
  branchZone = b?.timeZone || '';
  branchCurrency = b?.currency || '';
  branchCompany = b?.company || null;
};
/** The branch's own company for printouts (Dubai), or null for Mumbai's FIVEM India letterhead. */
export const branchCompanyInfo = () => branchCompany;
/** INR (Mumbai), AED (Dubai) or IRR (Bandar Abbas); INR before a branch is open. */
export const branchCurrencyCode = () => branchCurrency || 'INR';

/** Today's date (YYYY-MM-DD) where the branch is: India time in Mumbai, UAE time in Dubai. */
export function todayIn(timeZone = branchZone) {
  if (!timeZone) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}
