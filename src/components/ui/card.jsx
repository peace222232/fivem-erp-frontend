import { cn } from '@/lib/utils';

// Same card as the reference CRM: white, rounded, thin border, small shadow, 24px padding.
export const Card = ({ className, ...props }) => (
  <div className={cn('rounded-xl border bg-card text-card-foreground shadow-sm', className)} {...props} />
);

export const CardHeader = ({ className, ...props }) => (
  <div className={cn('flex flex-col gap-2 px-6 pt-6', className)} {...props} />
);

export const CardTitle = ({ className, ...props }) => (
  <h3 className={cn('text-base font-semibold leading-none text-card-foreground', className)} {...props} />
);

export const CardDescription = ({ className, ...props }) => (
  <p className={cn('text-sm text-muted-foreground', className)} {...props} />
);

export const CardContent = ({ className, ...props }) => <div className={cn('p-6', className)} {...props} />;
