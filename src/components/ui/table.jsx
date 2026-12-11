import { cn } from '@/lib/utils';

export const Table = ({ className, ...props }) => (
  <div className="w-full overflow-x-auto">
    <table className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>
);

export const THead = ({ className, ...props }) => (
  <thead className={cn('bg-navy-900 text-white', className)} {...props} />
);

export const TBody = ({ className, ...props }) => (
  <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />
);

export const TR = ({ className, ...props }) => (
  <tr className={cn('border-b transition-colors hover:bg-slate-50', className)} {...props} />
);

export const TH = ({ className, ...props }) => (
  <th
    className={cn('h-10 whitespace-nowrap px-3 text-left align-middle text-xs font-semibold uppercase tracking-wide', className)}
    {...props}
  />
);

export const TD = ({ className, ...props }) => (
  <td className={cn('whitespace-nowrap px-3 py-2 align-middle', className)} {...props} />
);
