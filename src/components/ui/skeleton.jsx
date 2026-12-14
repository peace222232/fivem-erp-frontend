import { cn } from '@/lib/utils';

/** Grey pulsing block shown in place of content while it loads (as in the reference). */
export function Skeleton({ className, ...props }) {
  return <div className={cn('animate-pulse rounded-md bg-muted-foreground/15', className)} {...props} />;
}
