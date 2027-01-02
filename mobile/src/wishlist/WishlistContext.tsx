import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { API_ROUTES } from '@buggybooks/contracts';
import type { Book, WishlistItem } from '@buggybooks/types';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';

export interface WishlistContextValue {
  items: WishlistItem[];
  itemCount: number;
  loading: boolean;
  error: string | null;
  isInWishlist: (bookId: string) => boolean;
  addToWishlist: (bookId: string) => Promise<{ items: WishlistItem[]; added: boolean }>;
  reorderWishlist: (bookIds: string[]) => Promise<void>;
  moveToCart: (bookId: string) => Promise<void>;
  removeFromWishlist: (bookId: string) => Promise<void>;
  clearWishlist: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { state, authedRequest } = useAuth();
  const { getMutationSeq: getCartMutationSeq, replaceCartItems, refreshCart } = useCart();
  const [rawItems, setRawItems] = useState<WishlistItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Monotonic sequence prevents out-of-order responses from overwriting newer wishlist state.
  const mutationSeq = useRef(0);
  // Separate load sequence ensures a superseded load/refresh never leaves the spinner stuck.
  const loadSeq = useRef(0);

  const refreshWishlist = useCallback(async () => {
    if (state.status !== 'signedIn') return;
    const seq = ++mutationSeq.current;
    const lSeq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const data = await authedRequest<WishlistItem[]>(API_ROUTES.wishlist);
      if (seq === mutationSeq.current) {
        setRawItems(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (seq === mutationSeq.current) {
        setError(err instanceof Error ? err.message : 'Could not load wishlist');
      }
    } finally {
      if (lSeq === loadSeq.current) {
        setLoaded(true);
        setLoading(false);
      }
    }
  }, [state.status, authedRequest]);

  useEffect(() => {
    let active = true;
    if (state.status !== 'signedIn') {
      return () => {
        active = false;
      };
    }

    const seq = ++mutationSeq.current;
    const lSeq = ++loadSeq.current;
    authedRequest<WishlistItem[]>(API_ROUTES.wishlist)
      .then((data) => {
        if (!active) return;
        if (seq === mutationSeq.current) {
          setRawItems(Array.isArray(data) ? data : []);
          setError(null);
        }
        if (lSeq === loadSeq.current) {
          setLoaded(true);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (seq === mutationSeq.current) {
          setError(err instanceof Error ? err.message : 'Could not load wishlist');
        }
        if (lSeq === loadSeq.current) {
          setLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [state.status, authedRequest]);

  const addToWishlist = useCallback(
    async (bookId: string) => {
      const seq = ++mutationSeq.current;
      const data = await authedRequest<{ items: WishlistItem[]; added: boolean }>(API_ROUTES.addToWishlist, {
        body: { bookId },
      });
      const nextItems = Array.isArray(data?.items) ? data.items : [];
      if (seq === mutationSeq.current) {
        setRawItems(nextItems);
        setError(null);
        setLoaded(true);
      }
      return { items: nextItems, added: Boolean(data?.added) };
    },
    [authedRequest],
  );

  const reorderWishlist = useCallback(
    async (bookIds: string[]) => {
      const seq = ++mutationSeq.current;
      setError(null);
      try {
        const data = await authedRequest<{ items: WishlistItem[] }>(API_ROUTES.reorderWishlist, {
          body: { bookIds },
        });
        if (seq === mutationSeq.current) {
          setRawItems(Array.isArray(data?.items) ? data.items : []);
          setLoaded(true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not reorder wishlist';
        if (seq === mutationSeq.current) setError(msg);
        throw err;
      }
    },
    [authedRequest],
  );

  const moveToCart = useCallback(
    async (bookId: string) => {
      const seq = ++mutationSeq.current;
      const cartSeq = getCartMutationSeq();
      setError(null);
      try {
        const data = await authedRequest<{ wishlist: WishlistItem[]; cart: Book[] }>(API_ROUTES.moveWishlistToCart, {
          params: { bookId },
        });
        if (seq === mutationSeq.current) {
          setRawItems(Array.isArray(data?.wishlist) ? data.wishlist : []);
          setLoaded(true);
          const replaced = replaceCartItems(Array.isArray(data?.cart) ? data.cart : [], cartSeq);
          if (!replaced) {
            void refreshCart();
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not move item to cart';
        if (seq === mutationSeq.current) setError(msg);
        throw err;
      }
    },
    [authedRequest, getCartMutationSeq, replaceCartItems, refreshCart],
  );

  const removeFromWishlist = useCallback(
    async (bookId: string) => {
      const seq = ++mutationSeq.current;
      setError(null);
      try {
        const data = await authedRequest<{ items: WishlistItem[] }>(API_ROUTES.removeFromWishlist, {
          params: { bookId },
        });
        if (seq === mutationSeq.current) {
          setRawItems(Array.isArray(data?.items) ? data.items : []);
          setLoaded(true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not remove from wishlist';
        if (seq === mutationSeq.current) setError(msg);
        throw err;
      }
    },
    [authedRequest],
  );

  const clearWishlist = useCallback(async () => {
    const seq = ++mutationSeq.current;
    setError(null);
    try {
      await authedRequest<{ success: boolean; items: WishlistItem[] }>(API_ROUTES.clearWishlist);
      if (seq === mutationSeq.current) {
        setRawItems([]);
        setLoaded(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not clear wishlist';
      if (seq === mutationSeq.current) setError(msg);
      throw err;
    }
  }, [authedRequest]);

  const isSignedIn = state.status === 'signedIn';
  const items = useMemo(() => (isSignedIn ? rawItems : []), [isSignedIn, rawItems]);
  const effectiveLoading = isSignedIn ? loading || !loaded : false;
  const effectiveError = isSignedIn ? error : null;
  const itemCount = items.length;

  const isInWishlist = useCallback((bookId: string) => items.some((item) => item.id === bookId), [items]);

  const value = useMemo(
    () => ({
      items,
      itemCount,
      loading: effectiveLoading,
      error: effectiveError,
      isInWishlist,
      addToWishlist,
      reorderWishlist,
      moveToCart,
      removeFromWishlist,
      clearWishlist,
      refreshWishlist,
    }),
    [
      items,
      itemCount,
      effectiveLoading,
      effectiveError,
      isInWishlist,
      addToWishlist,
      reorderWishlist,
      moveToCart,
      removeFromWishlist,
      clearWishlist,
      refreshWishlist,
    ],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
