import { renderHook, act, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useInfiniteBooks } from './useInfiniteBooks';
import { api } from '../api';
import type { Book, PaginatedBooks } from '@buggybooks/types';

vi.mock('../api', () => ({
  api: {
    getBooks: vi.fn(),
  },
}));

function makeBooks(startId: number, count: number): Book[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: String(startId + idx),
    title: `Book ${startId + idx}`,
    author: `Author ${startId + idx}`,
    price: 10 + idx,
    image: `img-${startId + idx}.png`,
  }));
}

describe('useInfiniteBooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not fetch when enabled is false', () => {
    const { result } = renderHook(() =>
      useInfiniteBooks({ enabled: false, query: '', limit: 5 }),
    );
    expect(api.getBooks).not.toHaveBeenCalled();
    expect(result.current.books).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.hasMore).toBe(false);
  });

  it('loads page 1, appends deduplicated page 2, and ignores duplicate in-flight loadMore calls', async () => {
    let resolvePage2: ((val: PaginatedBooks) => void) | undefined;
    const page2Promise = new Promise<PaginatedBooks>((resolve) => {
      resolvePage2 = resolve;
    });

    vi.mocked(api.getBooks)
      .mockResolvedValueOnce({
        books: makeBooks(1, 5),
        total: 8,
        page: 1,
        totalPages: 2,
        limit: 5,
      })
      .mockReturnValueOnce(page2Promise);

    const { result } = renderHook(() =>
      useInfiniteBooks({ enabled: true, query: '', limit: 5 }),
    );

    await waitFor(() => expect(result.current.books).toHaveLength(5));
    expect(result.current.hasMore).toBe(true);

    act(() => {
      result.current.loadMore();
      result.current.loadMore();
    });
    expect(api.getBooks).toHaveBeenCalledTimes(2);
    expect(result.current.loadingMore).toBe(true);

    await act(async () => {
      resolvePage2!({
        books: [...makeBooks(5, 1), ...makeBooks(6, 3)], // includes duplicate id "5"
        total: 8,
        page: 2,
        totalPages: 2,
        limit: 5,
      });
    });

    await waitFor(() => expect(result.current.loadingMore).toBe(false));
    expect(result.current.books.map((b) => b.id)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(result.current.hasMore).toBe(false);
  });

  it('discards stale responses when query changes', async () => {
    let resolveInitial: ((val: PaginatedBooks) => void) | undefined;
    const initialPromise = new Promise<PaginatedBooks>((resolve) => {
      resolveInitial = resolve;
    });

    vi.mocked(api.getBooks)
      .mockReturnValueOnce(initialPromise)
      .mockResolvedValueOnce({
        books: makeBooks(10, 1),
        total: 1,
        page: 1,
        totalPages: 1,
        limit: 5,
      });

    const { result, rerender } = renderHook(
      ({ query }) => useInfiniteBooks({ enabled: true, query, limit: 5 }),
      { initialProps: { query: '' } },
    );

    rerender({ query: 'match' });
    await waitFor(() => expect(result.current.books.map((b) => b.id)).toEqual(['10']));

    await act(async () => {
      resolveInitial!({
        books: makeBooks(1, 5),
        total: 5,
        page: 1,
        totalPages: 1,
        limit: 5,
      });
    });

    expect(result.current.books.map((b) => b.id)).toEqual(['10']);
  });

  it('recovers from undefined (401) responses on both initial load and loadMore without hanging', async () => {
    vi.mocked(api.getBooks)
      .mockResolvedValueOnce(undefined as unknown as PaginatedBooks)
      .mockResolvedValueOnce({
        books: makeBooks(1, 5),
        total: 10,
        page: 1,
        totalPages: 2,
        limit: 5,
      })
      .mockResolvedValueOnce(undefined as unknown as PaginatedBooks);

    const { result } = renderHook(() =>
      useInfiniteBooks({ enabled: true, query: '', limit: 5 }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Failed to load books.');

    act(() => {
      result.current.retry();
    });
    await waitFor(() => expect(result.current.books).toHaveLength(5));
    expect(result.current.error).toBeNull();

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => expect(result.current.loadingMore).toBe(false));
    expect(result.current.error).toBe('Failed to load more books.');
  });

  it('supports plain Array fallback and stops refetching on empty/non-advancing page 2', async () => {
    vi.mocked(api.getBooks)
      .mockResolvedValueOnce(makeBooks(1, 3) as unknown as PaginatedBooks)
      .mockResolvedValueOnce({
        books: makeBooks(1, 5),
        total: 10,
        page: 1,
        totalPages: 2,
        limit: 5,
      })
      .mockResolvedValueOnce({
        books: [],
        total: 10,
        page: 2,
        totalPages: 3,
        limit: 5,
      });

    const { result, rerender } = renderHook(
      ({ query }) => useInfiniteBooks({ enabled: true, query, limit: 5 }),
      { initialProps: { query: 'arr' } },
    );

    await waitFor(() => expect(result.current.books).toHaveLength(3));
    expect(result.current.hasMore).toBe(false);

    rerender({ query: 'empty-page' });
    await waitFor(() => expect(result.current.books).toHaveLength(5));
    expect(result.current.hasMore).toBe(true);

    act(() => {
      result.current.loadMore();
    });
    await waitFor(() => expect(result.current.loadingMore).toBe(false));
    expect(result.current.hasMore).toBe(false);
  });
});
