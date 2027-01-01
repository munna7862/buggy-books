import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import type { Book } from '@buggybooks/types';

interface UseBooksOptions {
  limit?: number;
  enabled?: boolean;
}

export function useBooks({ limit = 8, enabled = true }: UseBooksOptions = {}) {
  const [books, setBooks] = useState<Book[]>([]);
  const [query, setQuery] = useState('');
  const [inputValue, setInputValue] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [fetching, setFetching] = useState(enabled);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const requestKey = `${limit}::${page}::${query}`;

  const fetchBooks = useCallback(() => {
    setFetching(true);
    setError(null);
    return api.getBooks({ q: query, page, limit })
      .then((data) => {
        if (!data) {
          setLoadedKey(requestKey);
          return;
        }
        if (Array.isArray(data)) {
          setBooks(data);
          setTotalPages(1);
          setTotal(data.length);
        } else {
          setBooks(data.books);
          setTotalPages(data.totalPages);
          setTotal(data.total);
        }
        setLoadedKey(requestKey);
      })
      .catch((err: unknown) => {
        console.error('Failed to fetch books:', err);
        const message = err instanceof Error ? err.message : 'Failed to fetch books';
        setError(message);
        setLoadedKey(requestKey);
      })
      .finally(() => setFetching(false));
  }, [query, page, limit, requestKey]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let ignore = false;
    api.getBooks({ q: query, page, limit })
      .then((data) => {
        if (ignore) return;
        if (!data) {
          setLoadedKey(requestKey);
          return;
        }
        setError(null);
        if (Array.isArray(data)) {
          setBooks(data);
          setTotalPages(1);
          setTotal(data.length);
        } else {
          setBooks(data.books);
          setTotalPages(data.totalPages);
          setTotal(data.total);
        }
        setLoadedKey(requestKey);
      })
      .catch((err: unknown) => {
        if (ignore) return;
        console.error('Failed to fetch books:', err);
        const message = err instanceof Error ? err.message : 'Failed to fetch books';
        setError(message);
        setLoadedKey(requestKey);
      })
      .finally(() => {
        if (!ignore) setFetching(false);
      });

    return () => {
      ignore = true;
    };
  }, [query, page, limit, enabled, requestKey]);

  const loading = enabled && (fetching || loadedKey !== requestKey);

  const search = useCallback((searchQuery: string) => {
    setPage(1);
    setQuery(searchQuery);
  }, []);

  const changePage = useCallback((pageNumber: number) => {
    setPage(pageNumber);
  }, []);

  return {
    books,
    query,
    inputValue,
    setInputValue,
    page,
    totalPages,
    total,
    loading,
    error,
    search,
    changePage,
    refetch: fetchBooks
  };
}
export type { Book };
