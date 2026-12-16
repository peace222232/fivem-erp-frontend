import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Box, Eye, EyeOff, FileCheck2, KeyRound, Lock, Mail, Ship } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/context/AuthContext';
import { apiError } from '@/lib/utils';

// Copied from the reference CRM's login: brand panel on the left (large screens only),
// sign-in form on the right, results shown as toast messages.
export default function Login() {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/select-branch" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back! Choose your branch.', { title: 'Login Successful' });
      // Every login goes to Select Branch first (Mumbai or Dubai).
      navigate('/select-branch', { replace: true, state: { from: location.state?.from } });
    } catch (err) {
      toast.error(apiError(err, 'Invalid email or password. Please check them and try again.'), { title: 'Login Failed' });
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Brand side (large screens) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-deep p-12 text-white lg:flex lg:w-1/2">
        <div className="pointer-events-none absolute inset-0 opacity-10" aria-hidden="true">
          <div className="absolute left-0 top-0 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white blur-3xl" />
          <div className="absolute bottom-0 right-0 h-96 w-96 translate-x-1/2 translate-y-1/2 rounded-full bg-white blur-3xl" />
        </div>
        <BrandMark light className="relative" />
        <div className="relative flex flex-1 flex-col justify-center">
          <div className="max-w-lg space-y-6">
            <h2 className="text-5xl font-bold leading-tight">
              Book faster.
              <br />
              <span className="text-ice-200">Ship smarter.</span>
            </h2>
            <p className="max-w-md text-xl leading-relaxed text-white/80">
              Bookings, depot out, CROs and Bills of Lading for your ocean freight business, in one place.
            </p>
            <div className="flex flex-wrap gap-6 pt-2 text-sm text-white/70">
              <span className="flex items-center gap-2"><Ship className="h-4 w-4 text-ice-200" /> Bookings</span>
              <span className="flex items-center gap-2"><Box className="h-4 w-4 text-ice-200" /> Containers</span>
              <span className="flex items-center gap-2"><FileCheck2 className="h-4 w-4 text-ice-200" /> CRO and BL</span>
            </div>
          </div>
        </div>
        <p className="relative text-xs text-white/50">© {new Date().getFullYear()} FIVEM Shipping Agency Pvt. Ltd.</p>
      </div>

      {/* Sign-in side */}
      <div className="flex flex-1 items-center justify-center bg-background p-6 sm:p-8">
        <div className="w-full max-w-md animate-fade-in space-y-8">
          <BrandMark compact className="flex justify-center lg:hidden" />

          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Welcome back to FIVEM</h1>
            <p className="text-muted-foreground">Enter your credentials to access your account</p>
          </div>

          <form onSubmit={submit} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    required
                    placeholder="name@company.com"
                    className="h-11 pl-10"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-sm font-medium text-link hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                    className="h-11 pl-10 pr-10"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </div>

            <Button type="submit" className="h-11 w-full text-base" disabled={busy}>
              {busy ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Signing in...
                </span>
              ) : (
                'Sign in'
              )}
            </Button>
          </form>
        </div>
      </div>

      <Dialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset Password"
        description="FIVEM does not send password reset emails."
        className="sm:max-w-md"
        footer={<Button onClick={() => setForgotOpen(false)}>OK</Button>}
      >
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/10 p-4">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-brand-800 dark:text-primary" />
          <p className="text-sm text-foreground">
            Ask your administrator to set a new password for you. Then sign in with the new password and your usual email
            address.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
