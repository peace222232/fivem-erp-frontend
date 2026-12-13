import { cn } from '@/lib/utils';

export const Card = ({ className, ...props }) => (
  <div className={cn('rounded-xl border bg-card text-card-foreground shadow-[0_1px_2px_rgba(12,45,72,0.04)]', className)} {...props} />
);

export const CardHeader = ({ className, ...props }) => (
  <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...props} />
);

export const CardTitle = ({ className, ...props }) => (
  <h3 className={cn('text-base font-semibold leading-none text-brand-900', className)} {...props} />
);

export const CardContent = ({ className, ...props }) => <div className={cn('p-5 pt-0', className)} {...props} />;
