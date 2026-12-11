import { Label } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function FormField({ label, htmlFor, required, hint, error, className, children }) {
  return (
    <div className={cn('space-y-1', className)}>
      <Label htmlFor={htmlFor} required={required}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-red-600">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export const FormSection = ({ title, children }) => (
  <fieldset className="space-y-3">
    <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</legend>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
  </fieldset>
);
