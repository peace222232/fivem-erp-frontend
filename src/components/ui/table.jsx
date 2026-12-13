import { cn } from '@/lib/utils';

export const Table = ({ className, ...props }) => (
  <div className="w-full overflow-x-auto">
    <table className={cn('w-full caption-bottom text-sm', className)} {...props} />
  </div>
);

export const THead = ({ className, ...props }) => (
  <thead className={cn('bg-sand-100 text-slate-500', className)} {...props} />
);

export const TBody = ({ className, ...props }) => (
  <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />
);

export const TR = ({ className, ...props }) => (
  <tr className={cn('border-b transition-colors hover:bg-sand-50', className)} {...props} />
);

export const TH = ({ className, ...props }) => (
  <th
    className={cn('h-10 whitespace-nowrap px-3 text-left align-middle text-[11px] font-semibold uppercase tracking-wider', className)}
    {...props}
  />
);

export const TD = ({ className, ...props }) => (
  <td className={cn('whitespace-nowrap px-3 py-2 align-middle', className)} {...props} />
);
