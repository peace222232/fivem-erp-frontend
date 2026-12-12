import { ChevronLeft, ChevronRight, Loader2, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { PAGE_SIZE } from '@/hooks/useMasterList';

/**
 * Header bar (title, search, optional extra actions, ADD NEW) + table area + pagination,
 * shared by every master. Leave onAdd out to hide ADD NEW (e.g. masters only Admin can change).
 */
export default function MasterShell({ title, list, onAdd, searchPlaceholder, actions, children }) {
  const { search, setSearch, page, setPage, total, pages, loading, error } = list;
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder || 'Search…'}
              className="pl-8"
              aria-label="Search"
            />
          </div>
          {actions}
          {onAdd && (
            <Button onClick={onAdd}>
              <Plus className="h-4 w-4" />
              ADD NEW
            </Button>
          )}
        </div>
      </div>

      {error && <div className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

      {children}

      <div className="flex flex-col items-center justify-between gap-2 border-t px-4 py-3 text-sm sm:flex-row">
        <span className="text-muted-foreground">
          {total === 0 ? 'No records' : `Showing ${from}–${to} of ${total}`}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="h-4 w-4" /> Prev
          </Button>
          <span className="px-2 text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
