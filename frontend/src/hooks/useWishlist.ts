import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../api';
import type { WishlistItem } from '@buggybooks/types';

function normalizeWishlist(data: unknown): WishlistItem[] {
  if (!Array.isArray(data)) return [];
  return (data as WishlistItem[]).map((item, idx) => ({ ...item, priority: idx + 1 }));
}

export function useWishlist() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingOrder, setSavingOrder] = useState<boolean>(false);
  const [clearing, setClearing] = useState<boolean>(false);
  const [busyBookId, setBusyBookId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const itemsRef = useRef<WishlistItem[]>([]);
  const mutationSeqRef = useRef<number>(0);
  const activeMutationRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  const commitItems = useCallback((next: WishlistItem[]) => {
    itemsRef.current = next;
    if (mountedRef.current) {
      setItems(next);
    }
  }, []);

  const fetchAndApply = useCallback((seq: number) => {
    return api.getWishlist()
      .then((data) => {
        if (!data) return;
        if (mountedRef.current && seq === mutationSeqRef.current) {
          commitItems(normalizeWishlist(data));
        }
      })
      .catch(() => {
        if (mountedRef.current && seq === mutationSeqRef.current) {
          toast.error('Failed to load wishlist.');
        }
      })
      .finally(() => {
        if (mountedRef.current && seq === mutationSeqRef.current) {
          setLoading(false);
        }
      });
  }, [commitItems]);

  const refreshWishlist = useCallback(async () => {
    const seq = ++mutationSeqRef.current;
    await fetchAndApply(seq);
  }, [fetchAndApply]);

  useEffect(() => {
    mountedRef.current = true;
    const seq = ++mutationSeqRef.current;
    api.getWishlist()
      .then((data) => {
        if (!data) return;
        if (mountedRef.current && seq === mutationSeqRef.current) {
          commitItems(normalizeWishlist(data));
        }
      })
      .catch(() => {
        if (mountedRef.current && seq === mutationSeqRef.current) {
          toast.error('Failed to load wishlist.');
        }
      })
      .finally(() => {
        if (mountedRef.current && seq === mutationSeqRef.current) {
          setLoading(false);
        }
      });
    return () => {
      mountedRef.current = false;
    };
  }, [commitItems]);

  const isAnyBusy = savingOrder || clearing || busyBookId !== null;

  const reorderItems = useCallback(async (newOrderIds: string[], movedBookId?: string) => {
    if (activeMutationRef.current !== null) return;
    const previous = itemsRef.current;
    if (newOrderIds.length !== previous.length) return;
    if (previous.every((item, idx) => item.id === newOrderIds[idx])) return;

    const byId = new Map(previous.map((item) => [item.id, item]));
    const seen = new Set<string>();
    const optimistic: WishlistItem[] = [];
    for (let idx = 0; idx < newOrderIds.length; idx++) {
      const id = newOrderIds[idx];
      if (seen.has(id)) return;
      const found = byId.get(id);
      if (!found) return;
      seen.add(id);
      optimistic.push({ ...found, priority: idx + 1 });
    }

    const seq = ++mutationSeqRef.current;
    activeMutationRef.current = seq;
    commitItems(optimistic);
    setSavingOrder(true);

    const movedItem = movedBookId ? optimistic.find((item) => item.id === movedBookId) : undefined;
    try {
      const res = await api.reorderWishlist(newOrderIds);
      if (!res || !Array.isArray(res.items)) return;
      if (mountedRef.current && seq === mutationSeqRef.current) {
        commitItems(normalizeWishlist(res.items));
        if (movedItem) {
          setStatusMessage(`Moved "${movedItem.title}" to priority #${movedItem.priority}`);
        } else {
          setStatusMessage('Wishlist priority order updated.');
        }
      }
    } catch {
      if (mountedRef.current && seq === mutationSeqRef.current) {
        commitItems(previous);
        setStatusMessage('Failed to save wishlist order. Restored previous order.');
        toast.error('Failed to save wishlist order.');
      }
    } finally {
      if (activeMutationRef.current === seq) {
        activeMutationRef.current = null;
      }
      if (mountedRef.current) {
        setSavingOrder(false);
      }
    }
  }, [commitItems]);

  const moveItem = useCallback(async (bookId: string, direction: 'up' | 'down') => {
    if (activeMutationRef.current !== null) return;
    const current = itemsRef.current;
    const idx = current.findIndex((item) => item.id === bookId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= current.length) return;

    const reorderedIds = current.map((item) => item.id);
    const [moved] = reorderedIds.splice(idx, 1);
    reorderedIds.splice(targetIdx, 0, moved);
    await reorderItems(reorderedIds, bookId);
  }, [reorderItems]);

  const moveToCart = useCallback(async (bookId: string) => {
    if (activeMutationRef.current !== null) return;
    const target = itemsRef.current.find((item) => item.id === bookId);
    const seq = ++mutationSeqRef.current;
    activeMutationRef.current = seq;
    setBusyBookId(bookId);
    try {
      const res = await api.moveWishlistItemToCart(bookId);
      if (!res || !Array.isArray(res.wishlist)) return;
      if (mountedRef.current && seq === mutationSeqRef.current) {
        commitItems(normalizeWishlist(res.wishlist));
        const msg = target
          ? `Moved "${target.title}" to cart.`
          : 'Moved item to cart.';
        setStatusMessage(msg);
        toast.success(msg);
      }
    } catch {
      if (mountedRef.current && seq === mutationSeqRef.current) {
        toast.error('Failed to move book to cart.');
      }
    } finally {
      if (activeMutationRef.current === seq) {
        activeMutationRef.current = null;
      }
      if (mountedRef.current) {
        setBusyBookId(null);
      }
    }
  }, [commitItems]);

  const removeItem = useCallback(async (bookId: string) => {
    if (activeMutationRef.current !== null) return;
    const target = itemsRef.current.find((item) => item.id === bookId);
    const seq = ++mutationSeqRef.current;
    activeMutationRef.current = seq;
    setBusyBookId(bookId);
    try {
      const res = await api.removeFromWishlist(bookId);
      if (!res || !Array.isArray(res.items)) return;
      if (mountedRef.current && seq === mutationSeqRef.current) {
        commitItems(normalizeWishlist(res.items));
        const msg = target
          ? `Removed "${target.title}" from wishlist.`
          : 'Removed item from wishlist.';
        setStatusMessage(msg);
        toast.success(msg);
      }
    } catch {
      if (mountedRef.current && seq === mutationSeqRef.current) {
        toast.error('Failed to remove book from wishlist.');
      }
    } finally {
      if (activeMutationRef.current === seq) {
        activeMutationRef.current = null;
      }
      if (mountedRef.current) {
        setBusyBookId(null);
      }
    }
  }, [commitItems]);

  const clearWishlist = useCallback(async () => {
    if (activeMutationRef.current !== null) return;
    const seq = ++mutationSeqRef.current;
    activeMutationRef.current = seq;
    setClearing(true);
    try {
      const res = await api.clearWishlist();
      if (!res) return;
      if (mountedRef.current && seq === mutationSeqRef.current) {
        commitItems([]);
        setStatusMessage('Wishlist cleared.');
        toast.success('Wishlist cleared.');
      }
    } catch {
      if (mountedRef.current && seq === mutationSeqRef.current) {
        toast.error('Failed to clear wishlist.');
      }
    } finally {
      if (activeMutationRef.current === seq) {
        activeMutationRef.current = null;
      }
      if (mountedRef.current) {
        setClearing(false);
      }
    }
  }, [commitItems]);

  return {
    items,
    loading,
    savingOrder,
    clearing,
    busyBookId,
    isAnyBusy,
    statusMessage,
    refreshWishlist,
    reorderItems,
    moveItem,
    moveToCart,
    removeItem,
    clearWishlist,
  };
}
