import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Box, Eye, EyeOff, FileCheck2, Info, Loader2, Lock, Mail, Ship } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/input';
import { useAuth } from '@/context/AuthContext';
import { apiError, cn } from '@/lib/utils';

const iconField =
  'flex h-11 w-full rounded-xl border border-input bg-surface pl-10 pr-3 text-sm transition-colors ' +
  'placeholder:text-muted-foreground/80 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [forgotHelp, setForgotHelp] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (err) {
      setError(apiError(err, 'Login failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Brand side (large screens) */}
      <div className="relative hidden flex-1 flex-col overflow-hidden bg-deep p-12 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 opacity-10" aria-hidden="true">
          <div className="absolute left-0 top-0 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 translate-x-1/2 translate-y-1/2 rounded-full bg-white blur-3xl" />
        </div>
        <BrandMark light />
        <div className="relative mt-auto max-w-lg">
          <h2 className="text-5xl font-bold leading-tight">
            Book faster.
            <span className="block text-ice-200">Ship smarter.</span>
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-ice-100/90">
            Bookings, depot out, CROs and Bills of Lading for your ocean freight business, in one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-6 text-sm text-ice-100/90">
            <span className="flex items-center gap-2"><Ship className="h-4 w-4" /> Bookings</span>
            <span className="flex items-center gap-2"><Box className="h-4 w-4" /> Containers</span>
            <span className="flex items-center gap-2"><FileCheck2 className="h-4 w-4" /> CRO and BL</span>
          </div>
        </div>
        <p className="relative mt-12 text-xs text-ice-200/60">
          © {new Date().getFullYear()} FIVEM Shipping Agency Pvt. Ltd.
        </p>
      </div>

      {/* Sign-in side */}
      <div className="flex flex-1 items-center justify-center bg-sand-50 p-6">
        <form onSubmit={submit} className="w-full max-w-md space-y-6">
          <BrandMark compact className="mb-8 lg:hidden" />
          <div>
            <h1 className="text-3xl font-bold text-brand-900">Welcome back to FIVEM</h1>
            <p className="mt-2 text-sm text-muted-foreground">Sign in to your staff account.</p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm text-brand-900">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                placeholder="name@company.com"
                className={iconField}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-sm text-brand-900">Password</Label>
              <button
                type="button"
                onClick={() => setForgotHelp((v) => !v)}
                className="text-xs font-medium text-link hover:text-brand-800 hover:underline"
                aria-expanded={forgotHelp}
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                className={cn(iconField, 'pr-11')}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-sand-100 hover:text-brand-900"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {forgotHelp && (
              <p className="flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Ask your administrator to reset your password.
              </p>
            )}
          </div>

          <Button type="submit" className="h-11 w-full rounded-xl text-base" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign in
          </Button>
        </form>
      </div>
    </div>
  );
}
