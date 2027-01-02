import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import type { Order } from '@buggybooks/types';

export function useOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getOrders();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load order history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    api.getOrders()
      .then((data) => {
        if (!ignore) {
          setOrders(Array.isArray(data) ? data : []);
          setError('');
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : 'Unable to load order history');
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  return { orders, loading, error, refreshOrders };
}
