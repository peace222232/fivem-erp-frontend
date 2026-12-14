import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const PAGE_SIZES = [10, 20, 50, 100];

/** Page numbers to show: all when 5 or fewer, otherwise 1 … around the current page … last (-1 = "…"). */
function pageList(page, pages) {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  if (page <= 3) return [1, 2, 3, 4, -1, pages];
  if (page >= pages - 2) return [1, -1, pages - 3, pages - 2, pages - 1, pages];
  return [1, -1, page - 1, page, page + 1, -1, pages];
}

/** "Showing 1 – 15 of 42 bookings", rows per page, and numbered page buttons (as in the reference). */
export default function ListPagination({ page, pages, total, pageSize, onPage, onPageSize, loading, noun = 'records' }) {
  const from = total > 0 ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  const nav = (label, Icon, target, disabled) => (
    <Button variant="outline" size="sm" onClick={() => onPage(target)} disabled={disabled || loading} className="h-8 w-8 p-0" aria-label={label} title={label}>
      <Icon className="h-4 w-4" />
    </Button>
  );

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t p-4 sm:flex-row">
      <div className="flex flex-wrap items-center justify-center gap-4">
        <div className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{from}</span> – <span className="font-medium text-foreground">{to}</span> of{' '}
          <span className="font-medium text-foreground">{total}</span> {noun}
        </div>
        <label className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-8 rounded-md border border-input bg-transparent px-2 text-xs shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
          >
            {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>

      {pages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pages">
          {nav('First page', ChevronsLeft, 1, page <= 1)}
          {nav('Previous page', ChevronLeft, page - 1, page <= 1)}
          {pageList(page, pages).map((n, i) =>
            n === -1 ? (
              <span key={`gap-${i}`} className="px-2 text-muted-foreground">…</span>
            ) : (
              <Button
                key={n}
                variant={n === page ? 'default' : 'outline'}
                size="sm"
                onClick={() => onPage(n)}
                disabled={loading}
                aria-current={n === page ? 'page' : undefined}
                className={cn('h-8 w-8 p-0', n === page && 'bg-primary text-primary-foreground hover:bg-primary')}
              >
                {n}
              </Button>
            )
          )}
          {nav('Next page', ChevronRight, page + 1, page >= pages)}
          {nav('Last page', ChevronsRight, pages, page >= pages)}
        </nav>
      )}
    </div>
  );
}
