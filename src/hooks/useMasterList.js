import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiError } from '@/lib/utils';

export const PAGE_SIZE = 20;

/** Server-side search + pagination for a master list. pageSize sets the starting rows per page. */
export function useMasterList(api, { pageSize = PAGE_SIZE } = {}) {
  const [limit, setLimitState] = useState(pageSize);
  // ?search=… in the address (from the Ctrl+K search) fills the search box.
  const [urlParams] = useSearchParams();
  const urlSearch = urlParams.get('search') || '';
  const [search, setSearch] = useState(urlSearch);
  const [query, setQuery] = useState(urlSearch.trim());
  useEffect(() => {
    if (urlSearch) setSearch(urlSearch);
  }, [urlSearch]);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Debounce typing in the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.list({ search: query, page, limit });
      // If the last row on a page was deleted, step back a page.
      if (res.data.length === 0 && page > 1) setPage(page - 1);
      else setResult(res);
    } catch (err) {
      setError(apiError(err, 'Could not load records'));
    } finally {
      setLoading(false);
    }
  }, [api, query, page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  const setLimit = (n) => {
    setLimitState(n);
    setPage(1);
  };

  return { search, setSearch, page, setPage, ...result, limit, setLimit, loading, error, reload: load };
}
