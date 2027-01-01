import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { Book, PaginatedBooks } from '@buggybooks/types';

interface UseInfiniteBooksOptions {
  enabled: boolean;
  query: string;
  limit?: number;
}

interface InfiniteBooksState {
  key: string | null;
  books: Book[];
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  loadingMore: boolean;
  exhausted: boolean;
  error: string | null;
}

const EMPTY_BOOKS: Book[] = [];

const INITIAL_STATE: InfiniteBooksState = {
  key: null,
  books: EMPTY_BOOKS,
  total: 0,
  page: 0,
  totalPages: 1,
  loading: false,
  loadingMore: false,
  exhausted: false,
  error: null,
};

function mergeUniqueBooks(existing: Book[], incoming: Book[]): Book[] {
  const seen = new Set(existing.map((b) => b.id));
  const merged = [...existing];
  for (const book of incoming) {
    if (!seen.has(book.id)) {
      seen.add(book.id);
      merged.push(book);
    }
  }
  return merged;
}

function parseBooksResponse(data: Book[] | PaginatedBooks, requestedPage: number): {
  books: Book[];
  total: number;
  page: number;
  totalPages: number;
} {
  if (Array.isArray(data)) {
    return {
      books: data,
      total: data.length,
      page: 1,
      totalPages: 1,
    };
  }
  return {
    books: Array.isArray(data.books) ? data.books : EMPTY_BOOKS,
    total: typeof data.total === 'number' ? data.total : 0,
    page: typeof data.page === 'number' ? data.page : requestedPage,
    totalPages: typeof data.totalPages === 'number' ? Math.max(0, data.totalPages) : 1,
  };
}

export function useInfiniteBooks({ enabled, query, limit = 5 }: UseInfiniteBooksOptions) {
  const activeKey = enabled ? `${limit}::${query}` : null;
  const [state, setState] = useState<InfiniteBooksState>(INITIAL_STATE);

  const mountedRef = useRef(true);
  const activeKeyRef = useRef<string | null>(activeKey);
  const requestSeqRef = useRef(0);
  const inFlightPageRef = useRef<number | null>(null);
  const pageRef = useRef(0);
  const totalPagesRef = useRef(1);
  const exhaustedRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const loadingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    activeKeyRef.current = activeKey;
  }, [activeKey]);

  const fetchFirstPage = useCallback((key: string, searchQuery: string, pageLimit: number) => {
    const seq = ++requestSeqRef.current;
    inFlightPageRef.current = 1;
    loadingRef.current = true;
    loadingMoreRef.current = false;
    exhaustedRef.current = false;
    pageRef.current = 0;
    totalPagesRef.current = 1;

    api.getBooks({ q: searchQuery, page: 1, limit: pageLimit })
      .then((data) => {
        if (!mountedRef.current || seq !== requestSeqRef.current || activeKeyRef.current !== key) return;
        if (!data) {
          setState({
            key,
            books: EMPTY_BOOKS,
            total: 0,
            page: 0,
            totalPages: 1,
            loading: false,
            loadingMore: false,
            exhausted: true,
            error: 'Failed to load books.',
          });
          return;
        }
        const parsed = parseBooksResponse(data, 1);
        const merged = mergeUniqueBooks(EMPTY_BOOKS, parsed.books);
        const exhausted = parsed.page >= parsed.totalPages || merged.length >= parsed.total;
        pageRef.current = parsed.page;
        totalPagesRef.current = parsed.totalPages;
        exhaustedRef.current = exhausted;
        setState({
          key,
          books: merged,
          total: parsed.total,
          page: parsed.page,
          totalPages: parsed.totalPages,
          loading: false,
          loadingMore: false,
          exhausted,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (!mountedRef.current || seq !== requestSeqRef.current || activeKeyRef.current !== key) return;
        const message = err instanceof Error ? err.message : 'Failed to load books.';
        setState({
          key,
          books: EMPTY_BOOKS,
          total: 0,
          page: 0,
          totalPages: 1,
          loading: false,
          loadingMore: false,
          exhausted: false,
          error: message,
        });
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          inFlightPageRef.current = null;
          loadingRef.current = false;
        }
      });
  }, []);

  useEffect(() => {
    if (!enabled || activeKey === null) {
      requestSeqRef.current += 1;
      inFlightPageRef.current = null;
      loadingRef.current = false;
      loadingMoreRef.current = false;
      exhaustedRef.current = false;
      pageRef.current = 0;
      totalPagesRef.current = 1;
      return;
    }
    fetchFirstPage(activeKey, query, limit);
    return () => {
      requestSeqRef.current += 1;
      inFlightPageRef.current = null;
      loadingRef.current = false;
      loadingMoreRef.current = false;
    };
  }, [enabled, activeKey, query, limit, fetchFirstPage]);

  const isCurrentKey = activeKey !== null && state.key === activeKey;
  const books = isCurrentKey ? state.books : EMPTY_BOOKS;
  const total = isCurrentKey ? state.total : 0;
  const page = isCurrentKey ? state.page : 0;
  const totalPages = isCurrentKey ? state.totalPages : 1;
  const loading = activeKey !== null && (!isCurrentKey || state.loading);
  const loadingMore = isCurrentKey ? state.loadingMore : false;
  const exhausted = isCurrentKey ? state.exhausted : false;
  const error = isCurrentKey ? state.error : null;
  const hasMore = activeKey !== null && !loading && !exhausted && page < totalPages && total > books.length;

  const loadMore = useCallback(() => {
    if (!enabled || activeKey === null) return;
    if (loadingRef.current || loadingMoreRef.current || exhaustedRef.current) return;
    const nextPage = pageRef.current + 1;
    if (pageRef.current === 0 || pageRef.current >= totalPagesRef.current) return;
    if (inFlightPageRef.current === nextPage) return;

    const key = activeKey;
    const seq = ++requestSeqRef.current;
    inFlightPageRef.current = nextPage;
    loadingMoreRef.current = true;
    setState((prev) => (prev.key === key ? { ...prev, loadingMore: true, error: null } : prev));

    api.getBooks({ q: query, page: nextPage, limit })
      .then((data) => {
        if (!mountedRef.current || seq !== requestSeqRef.current || activeKeyRef.current !== key) return;
        if (!data) {
          setState((prev) => (prev.key === key ? { ...prev, loadingMore: false, error: 'Failed to load more books.' } : prev));
          return;
        }
        const parsed = parseBooksResponse(data, nextPage);
        setState((prev) => {
          if (prev.key !== key) return prev;
          const merged = mergeUniqueBooks(prev.books, parsed.books);
          const didNotAdvance = parsed.books.length === 0 || parsed.page <= prev.page || merged.length === prev.books.length;
          const nextExhausted = didNotAdvance || parsed.page >= parsed.totalPages || merged.length >= parsed.total;
          pageRef.current = Math.max(prev.page, parsed.page);
          totalPagesRef.current = parsed.totalPages;
          exhaustedRef.current = nextExhausted;
          return {
            key,
            books: merged,
            total: parsed.total,
            page: pageRef.current,
            totalPages: parsed.totalPages,
            loading: false,
            loadingMore: false,
            exhausted: nextExhausted,
            error: null,
          };
        });
      })
      .catch((err: unknown) => {
        if (!mountedRef.current || seq !== requestSeqRef.current || activeKeyRef.current !== key) return;
        const message = err instanceof Error ? err.message : 'Failed to load more books.';
        setState((prev) => (prev.key === key ? { ...prev, loadingMore: false, error: message } : prev));
      })
      .finally(() => {
        if (seq === requestSeqRef.current) {
          inFlightPageRef.current = null;
          loadingMoreRef.current = false;
        }
      });
  }, [enabled, activeKey, query, limit]);

  const retry = useCallback(() => {
    if (!enabled || activeKey === null || loadingRef.current || loadingMoreRef.current) return;
    if (pageRef.current === 0 || books.length === 0) {
      setState({
        key: activeKey,
        books: EMPTY_BOOKS,
        total: 0,
        page: 0,
        totalPages: 1,
        loading: true,
        loadingMore: false,
        exhausted: false,
        error: null,
      });
      fetchFirstPage(activeKey, query, limit);
    } else {
      loadMore();
    }
  }, [enabled, activeKey, books.length, fetchFirstPage, query, limit, loadMore]);

  return {
    books,
    total,
    page,
    totalPages,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    retry,
  };
}
