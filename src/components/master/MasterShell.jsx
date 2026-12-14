import { Database, Loader2, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ListPagination from '@/components/list/ListPagination';
import { ICON_COLORS } from '@/components/dashboard/colors';
import { cn } from '@/lib/utils';

/**
 * Shared frame for every master, in the reference CRM's list style (same as the booking list):
 * search box on the left with the buttons on the right, the table in a rounded card with a
 * titled header, and "Showing / Rows per page / page numbers" along the bottom.
 * Leave onAdd out to hide Add New (e.g. masters only Admin can change).
 */
export default function MasterShell({ title, icon: Icon = Database, list, onAdd, searchPlaceholder, actions, children }) {
  const { search, setSearch, page, setPage, total, pages, loading, error, limit, setLimit } = list;

  return (
    <div className="animate-fade-in space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder || 'Search…'}
            className="h-10 bg-background/50 pl-9 pr-9 transition-all focus:bg-background"
            aria-label="Search"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 [&_button]:h-10 [&_select]:h-10">
          {actions}
          {onAdd && (
            <Button onClick={onAdd} className="px-4 font-semibold shadow-sm transition-all hover:shadow-md">
              <Plus className="h-4 w-4" />
              Add New
            </Button>
          )}
        </div>
      </div>

      <div className="relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
          <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border', ICON_COLORS.primary)}>
            <Icon className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{total}</span>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-label="Loading" />}
        </div>

        {error && (
          <div className="border-b border-destructive/20 bg-destructive/10 px-5 py-2 text-sm text-destructive" role="alert">
            {error}
          </div>
        )}

        {children}

        <ListPagination
          page={page}
          pages={pages}
          total={total}
          pageSize={limit}
          onPage={setPage}
          onPageSize={setLimit}
          loading={loading}
        />
      </div>
    </div>
  );
}
