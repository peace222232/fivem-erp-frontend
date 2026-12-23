import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import http, { TOKEN_KEY } from '@/api/http';
import { setBranchInfo, storedBranch, storeBranch } from '@/lib/branch';

/** Remembers the branch's time zone and currency (for "today" on date boxes, money format) as soon as a branch is open. */
const zoneOf = (b) => {
  setBranchInfo(b);
  return b;
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // The branch this tab works in: { code, name, currency, tax, timeZone, banks, company, … } from the server.
  const [branch, setBranch] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return;
    }
    const code = storedBranch();
    http
      .get('/auth/me')
      .then(async (r) => {
        setUser(r.data.user);
        if (code && r.data.user.branches?.includes(code)) {
          const b = await http.get(`/branches/${code}`).catch(() => null);
          if (b) setBranch(zoneOf(b.data));
          else storeBranch('');
        } else storeBranch('');
      })
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await http.post('/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, data.token);
    // After every login the Select Branch screen comes first.
    storeBranch('');
    setBranch(zoneOf(null));
    setUser(data.user);
    return data.user;
  }, []);

  /** Opens a branch (Select Branch / Change Branch). */
  const chooseBranch = useCallback(async (code) => {
    const { data } = await http.get(`/branches/${code}`);
    storeBranch(data.code);
    setBranch(zoneOf(data));
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    storeBranch('');
    setBranch(zoneOf(null));
    setUser(null);
  }, []);

  const isAdmin = user?.role === 'Admin';
  // canAccounts: Admin or Accounts (invoice approval, payments, exchange rates, Income Master).
  const canAccounts = isAdmin || user?.role === 'Accounts';
  const value = { user, loading, login, logout, isAdmin, canAccounts, branch, chooseBranch };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/**
 * The branch being worked in, with the words that differ: Mumbai and Mundra bill GST in INR, Dubai VAT in AED, Bandar Abbas VAT in IRR.
 * Screens use these instead of writing "GST" or "₹" themselves.
 */
export function useBranch() {
  const { branch } = useContext(AuthContext);
  const b = branch || { code: 'MUM', name: 'Mumbai', currency: 'INR', tax: 'GST', timeZone: 'Asia/Kolkata', countryCode: 'IN', banks: [], regions: [] };
  const isVat = b.tax === 'VAT';
  return {
    ...b,
    isVat,
    isIran: b.countryCode === 'IR',
    // Dubai: TRN and emirate; Bandar Abbas: Tax No and province.
    regions: b.regions || b.emirates || [],
    taxNoWord: b.taxNoWord || 'TRN',
    regionWord: b.regionWord || 'Emirate',
    stateCode: b.stateCode || '27', // GST state: 27 Maharashtra (Mumbai), 24 Gujarat (Mundra)
    decimals: b.decimals ?? 2,
    maxRate: b.maxRate || 1000,
    taxWord: isVat ? 'VAT' : 'GST',
    cur: b.currency, // INR / AED / IRR
  };
}
