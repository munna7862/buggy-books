import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCart = useCallback(async () => {
    if (state.status !== 'signedIn') return;
    setLoading(true);
    setError(null);
    try {
      const data = await authedRequest<Book[]>(API_ROUTES.cart);
      setRawItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load cart');
    } finally {
      setLoading(false);
    }
  }, [state.status, authedRequest]);

  useEffect(() => {
    let active = true;
    if (state.status !== 'signedIn') {
      return () => {
        active = false;
      };
    }

    authedRequest<Book[]>(API_ROUTES.cart)
      .then((data) => {
        if (active) setRawItems(Array.isArray(data) ? data : []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load cart');
      });

    return () => {
      active = false;
    };
  }, [state.status, authedRequest]);

  const addToCart = useCallback(
    async (bookId: string) => {
      setError(null);
      try {
        const data = await authedRequest<Book[]>(API_ROUTES.addToCart, { body: { bookId } });
        setRawItems(Array.isArray(data) ? data : []);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not add to cart';
        setError(msg);
        throw err;
      }
    },
    [authedRequest],
  );

  const removeFromCart = useCallback(
    async (bookId: string) => {
      setError(null);
      try {
        const data = await authedRequest<Book[]>(API_ROUTES.removeFromCart, { params: { bookId } });
        setRawItems(Array.isArray(data) ? data : []);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not remove from cart';
        setError(msg);
        throw err;
      }
    },
    [authedRequest],
  );

  const clearCart = useCallback(async () => {
    setError(null);
    try {
      await authedRequest<{ success: boolean }>(API_ROUTES.clearCart);
      setRawItems([]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not clear cart';
      setError(msg);
      throw err;
    }
  }, [authedRequest]);

  const items = useMemo(() => (state.status === 'signedIn' ? rawItems : []), [state.status, rawItems]);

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
      loading,
      error,
      addToCart,
      removeFromCart,
      clearCart,
      refreshCart,
    }),
    [items, cartSummary, itemCount, total, loading, error, addToCart, removeFromCart, clearCart, refreshCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
