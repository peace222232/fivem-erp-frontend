import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

// Same field style as the reference CRM: light border, focus ring in soft gold.
const fieldClass =
  'flex h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs outline-none transition-[color,box-shadow] md:text-sm dark:bg-input/30 ' +
  'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground ' +
  'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 ' +
  'aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/20 ' +
  'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50';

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
    <label className={cn('text-sm font-medium leading-none text-foreground', className)} {...props}>
      {children}
      {required && <span className="ml-0.5 text-destructive">*</span>}
    </label>
  );
}
