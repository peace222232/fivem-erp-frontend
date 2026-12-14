import { cn } from '@/lib/utils';

// Table look from the reference CRM's leads list: tinted header with bold uppercase titles, soft row lines.

export const Table = ({ className, ...props }) => (
  <div className="w-full overflow-x-auto">
    <table className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>
);

export const THead = ({ className, ...props }) => (
  <thead className={cn('bg-muted/30 [&_tr]:border-b [&_tr]:border-border/60 [&_tr:hover]:bg-muted/30', className)} {...props} />
);

export const TBody = ({ className, ...props }) => (
  <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />
);

export const TR = ({ className, ...props }) => (
  <tr className={cn('border-b border-border/40 transition-colors hover:bg-muted/40', className)} {...props} />
);

export const TH = ({ className, ...props }) => (
  <th
    className={cn('h-12 whitespace-nowrap px-4 py-3 text-left align-middle text-[12px] font-bold uppercase tracking-wider text-foreground/70', className)}
    {...props}
  />
);

export const TD = ({ className, ...props }) => (
  <td className={cn('whitespace-nowrap px-4 py-2 align-middle', className)} {...props} />
);
