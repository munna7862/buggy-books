import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { API_ROUTES } from '@buggybooks/contracts';
import type { Book } from '@buggybooks/types';
import { useAuth } from '../auth/AuthContext';

export interface CartItemSummary {
  book: Book;
  quantity: number;
}

export interface CartContextValue {
  items: Book[];
  cartSummary: CartItemSummary[];
  itemCount: number;
  total: number;
  loading: boolean;
  error: string | null;
  addToCart: (bookId: string) => Promise<void>;
  removeFromCart: (bookId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  getMutationSeq: () => number;
  replaceCartItems: (items: Book[], expectedSeq?: number) => boolean;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { state, authedRequest } = useAuth();
  const [rawItems, setRawItems] = useState<Book[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Monotonic sequence prevents out-of-order responses from overwriting newer cart state.
  const mutationSeq = useRef(0);
  // Separate load sequence ensures a superseded load/refresh never leaves the spinner stuck.
  const loadSeq = useRef(0);

  const refreshCart = useCallback(async () => {
    if (state.status !== 'signedIn') return;
    const seq = ++mutationSeq.current;
    const lSeq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    try {
      const data = await authedRequest<Book[]>(API_ROUTES.cart);
      if (seq === mutationSeq.current) {
        setRawItems(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (seq === mutationSeq.current) {
        setError(err instanceof Error ? err.message : 'Could not load cart');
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
    authedRequest<Book[]>(API_ROUTES.cart)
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
          setError(err instanceof Error ? err.message : 'Could not load cart');
        }
        if (lSeq === loadSeq.current) {
          setLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [state.status, authedRequest]);

  const addToCart = useCallback(
    async (bookId: string) => {
      const seq = ++mutationSeq.current;
      const data = await authedRequest<Book[]>(API_ROUTES.addToCart, { body: { bookId } });
      if (seq === mutationSeq.current) {
        setRawItems(Array.isArray(data) ? data : []);
        setLoaded(true);
      }
    },
    [authedRequest],
  );

  const removeFromCart = useCallback(
    async (bookId: string) => {
      const seq = ++mutationSeq.current;
      setError(null);
      try {
        const data = await authedRequest<Book[]>(API_ROUTES.removeFromCart, { params: { bookId } });
        if (seq === mutationSeq.current) {
          setRawItems(Array.isArray(data) ? data : []);
          setLoaded(true);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not remove from cart';
        if (seq === mutationSeq.current) setError(msg);
        throw err;
      }
    },
    [authedRequest],
  );

  const clearCart = useCallback(async () => {
    const seq = ++mutationSeq.current;
    setError(null);
    try {
      await authedRequest<{ success: boolean }>(API_ROUTES.clearCart);
      if (seq === mutationSeq.current) {
        setRawItems([]);
        setLoaded(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not clear cart';
      if (seq === mutationSeq.current) setError(msg);
      throw err;
    }
  }, [authedRequest]);

  const getMutationSeq = useCallback(() => mutationSeq.current, []);

  const replaceCartItems = useCallback((nextItems: Book[], expectedSeq?: number): boolean => {
    if (expectedSeq !== undefined && expectedSeq !== mutationSeq.current) {
      return false;
    }
    ++mutationSeq.current;
    ++loadSeq.current;
    setRawItems(Array.isArray(nextItems) ? nextItems : []);
    setError(null);
    setLoaded(true);
    setLoading(false);
    return true;
  }, []);

  const isSignedIn = state.status === 'signedIn';
  const items = useMemo(() => (isSignedIn ? rawItems : []), [isSignedIn, rawItems]);
  const effectiveLoading = isSignedIn ? loading || !loaded : false;
  const effectiveError = isSignedIn ? error : null;

  const cartSummary = useMemo(() => {
    const map = new Map<string, { book: Book; quantity: number }>();
    for (const item of items) {
      const existing = map.get(item.id);
      if (existing) {
        existing.quantity += 1;
      } else {
        map.set(item.id, { book: item, quantity: 1 });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const itemCount = items.length;
  const total = useMemo(() => items.reduce((sum, item) => sum + (item.price || 0), 0), [items]);

  const value = useMemo(
    () => ({
      items,
      cartSummary,
      itemCount,
      total,
      loading: effectiveLoading,
      error: effectiveError,
      addToCart,
      removeFromCart,
      clearCart,
      refreshCart,
      getMutationSeq,
      replaceCartItems,
    }),
    [
      items,
      cartSummary,
      itemCount,
      total,
      effectiveLoading,
      effectiveError,
      addToCart,
      removeFromCart,
      clearCart,
      refreshCart,
      getMutationSeq,
      replaceCartItems,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
