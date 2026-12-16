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

/** Money with the branch's currency: ₹1,234.50 (Mumbai) or AED 1,234.50 (Dubai). */
export function money(n, currency = 'INR') {
  const v = Number(n || 0).toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
/** INR (Mumbai) or AED (Dubai); INR before a branch is open. */
export const branchCurrencyCode = () => branchCurrency || 'INR';

/** Today's date (YYYY-MM-DD) where the branch is: India time in Mumbai, UAE time in Dubai. */
export function todayIn(timeZone = branchZone) {
  if (!timeZone) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}
