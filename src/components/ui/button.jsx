import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

// Same variants and sizes as the reference CRM's buttons.
const variants = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/95',
  destructive:
    'bg-destructive text-destructive-foreground hover:bg-destructive/85 active:bg-destructive/80 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:hover:bg-destructive/70',
  outline:
    'border border-border/60 bg-muted/30 text-foreground/90 shadow-sm hover:border-border/80 hover:bg-muted/50 hover:text-foreground active:bg-muted/60 dark:border-input dark:bg-input/30 dark:text-foreground dark:hover:bg-input/50',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/85 active:bg-secondary/80',
  ghost: 'text-foreground/80 hover:bg-muted/60 hover:text-foreground active:bg-muted/70 dark:text-foreground dark:hover:bg-accent/50',
  link: 'text-primary underline-offset-4 hover:text-primary/80 hover:underline',
};

const sizes = {
  default: 'h-9 px-4 py-2 has-[>svg]:px-3',
  sm: 'h-8 gap-1.5 px-3 has-[>svg]:px-2.5',
  lg: 'h-10 px-6 has-[>svg]:px-4',
  icon: 'h-9 w-9',
  'icon-sm': 'h-8 w-8',
  'icon-lg': 'h-10 w-10',
};

export const Button = forwardRef(function Button(
  { className, variant = 'default', size = 'default', type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium outline-none transition-all [&_svg]:pointer-events-none [&_svg]:shrink-0',
        'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
        'disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
});
