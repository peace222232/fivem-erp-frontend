import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Building2, LogOut, MapPin } from 'lucide-react';
import http from '@/api/http';
import BrandMark from '@/components/BrandMark';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { apiError, cn } from '@/lib/utils';

/**
 * Shown after every login, and from "Change Branch" in the top bar (like TransVision's Select Branch):
 * the person picks the branch to work in. Only the branches they may enter are listed.
 */
export default function SelectBranch() {
  const { user, branch, chooseBranch, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [list, setList] = useState(null);
  const [code, setCode] = useState(branch?.code || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    http
      .get('/branches')
      .then((r) => {
        const mine = r.data.branches.filter((b) => b.allowed);
        setList(mine);
        setCode((c) => c || mine[0]?.code || '');
      })
      .catch((err) => toast.error(apiError(err, 'Could not load the branches'), { title: 'Select Branch' }));
  }, [toast]);

  const open = async (e) => {
    e.preventDefault();
    if (!code) return;
    setBusy(true);
    try {
      const b = await chooseBranch(code);
      const from = location.state?.from?.pathname;
      // After a change of branch, start on the dashboard: the page you were on showed the other branch's records.
      navigate(!branch && from && from !== '/select-branch' ? from : '/dashboard', { replace: true });
      toast.success(`You are working in ${b.name}`, { title: 'Branch selected' });
    } catch (err) {
      toast.error(apiError(err, 'Could not open this branch'), { title: 'Select Branch' });
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md animate-fade-in space-y-8 rounded-xl border bg-card p-8 shadow-sm">
        <BrandMark compact className="flex justify-center" />
        <div className="space-y-1 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Select Branch</h1>
          <p className="text-sm text-muted-foreground">
            Welcome, {user?.name}. Choose the branch you want to work in.
          </p>
        </div>

        <form onSubmit={open} className="space-y-6">
          <div className="space-y-2">
            <Label>Branch</Label>
            {list === null ? (
              <div className="h-24 animate-pulse rounded-lg bg-muted" />
            ) : list.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                No branch is ticked for your login. Ask Admin to tick a branch for you in Employees.
              </p>
            ) : (
              <div role="radiogroup" aria-label="Branch" className={cn('grid gap-3', list.length < 3 && 'sm:grid-cols-2')}>
                {list.map((b) => (
                  <button
                    key={b.code}
                    type="button"
                    role="radio"
                    aria-checked={code === b.code}
                    onClick={() => setCode(b.code)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border-2 p-4 text-left transition-colors',
                      code === b.code ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50 hover:bg-muted'
                    )}
                  >
                    <MapPin className={cn('h-5 w-5 shrink-0', code === b.code ? 'text-primary' : 'text-muted-foreground')} />
                    <span>
                      <span className="block font-semibold uppercase tracking-wide text-foreground">{b.name}</span>
                      {branch?.code === b.code && <span className="block text-xs text-muted-foreground">Working here now</span>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button type="submit" className="h-11 w-full text-base" disabled={busy || !code}>
            <Building2 className="mr-2 h-4 w-4" />
            {busy ? 'Opening…' : `Continue to ${list?.find((b) => b.code === code)?.name || 'branch'}`}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t pt-4 text-sm">
          {branch ? (
            <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate(-1)}>
              Back to {branch.name}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="flex items-center font-medium text-destructive hover:underline"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
          >
            <LogOut className="mr-1.5 h-4 w-4" />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
