import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

const fieldClass =
  'flex h-9 w-full rounded-lg border border-input bg-surface px-3 py-1 text-sm transition-colors ' +
  'placeholder:text-muted-foreground/80 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-100 ' +
  'disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70';

export const Input = forwardRef(function Input({ className, type = 'text', ...props }, ref) {
  return <input ref={ref} type={type} className={cn(fieldClass, className)} {...props} />;
});

export const Select = forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(fieldClass, 'pr-8', className)} {...props}>
      {children}
    </select>
  );
});

export function Label({ className, required, children, ...props }) {
  return (
    <label className={cn('text-xs font-medium text-slate-700', className)} {...props}>
      {children}
      {required && <span className="ml-0.5 text-destructive">*</span>}
    </label>
  );
}
