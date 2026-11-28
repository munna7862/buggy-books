import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { API_ROUTES, MOBILE_TEST_IDS, orderRowTestId } from '@buggybooks/contracts';
import type { Order } from '@buggybooks/types';
import { useAuth } from '../auth/AuthContext';
import { colors } from '../theme';

const ids = MOBILE_TEST_IDS.orders;

export function OrdersScreen() {
  const { authedRequest } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadOrders() {
    setLoading(true);
    setError(null);
    try {
      const data = await authedRequest<Order[]>(API_ROUTES.orders);
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load orders');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    authedRequest<Order[]>(API_ROUTES.orders)
      .then((data) => {
        if (active) setOrders(Array.isArray(data) ? data : []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load orders');
      });
    return () => {
      active = false;
    };
  }, [authedRequest]);

  const sortedOrders = useMemo(() => {
    if (!orders) return null;
    return [...orders].sort((a, b) => {
      const ta = Date.parse(a.date ?? '') || 0;
      const tb = Date.parse(b.date ?? '') || 0;
      return tb - ta;
    });
  }, [orders]);

  function renderOrder({ item }: { item: Order }) {
    const parsedDate = item.date ? new Date(item.date) : null;
    const formattedDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toLocaleDateString() : '';
    const shortId = (item.id ?? '').slice(0, 8);
    const formattedTotal = (typeof item.total === 'number' ? item.total : 0).toFixed(2);
    const itemNames = (item.items || []).map((b) => b.title).join(', ');

    return (
      <View testID={orderRowTestId(item.id)} style={styles.orderCard}>
        <View style={styles.orderHeader}>
          <Text style={styles.orderId}>Order #{shortId}</Text>
          <Text style={styles.orderTotal}>${formattedTotal}</Text>
        </View>
        {formattedDate ? <Text style={styles.orderDate}>{formattedDate}</Text> : null}
        {item.customerName ? <Text style={styles.customerName}>Customer: {item.customerName}</Text> : null}
        {itemNames ? <Text style={styles.orderItems} numberOfLines={2}>Items: {itemNames}</Text> : null}
      </View>
    );
  }

  const isLoading = loading || (sortedOrders === null && !error);

  return (
    <View style={styles.container} testID={ids.screen}>
      <Text style={styles.header} accessibilityRole="header">
        Your Orders
      </Text>

      {error ? (
        <View style={styles.errorContainer}>
          <Text testID={ids.error} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
          <Pressable
            testID={ids.retry}
            accessibilityRole="button"
            accessibilityLabel="Retry loading orders"
            onPress={() => void loadOrders()}
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {isLoading && !sortedOrders ? (
        <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
      ) : sortedOrders && sortedOrders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text testID={ids.empty} style={styles.emptyText}>
            No orders yet
          </Text>
        </View>
      ) : sortedOrders ? (
        <FlatList
          testID={ids.list}
          data={sortedOrders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrder}
          contentContainerStyle={styles.listContent}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  header: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 16 },
  loader: { marginTop: 40 },
  errorContainer: { marginBottom: 16 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 8 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 18, color: colors.muted, fontWeight: '600' },
  listContent: { paddingBottom: 16 },
  orderCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  orderId: { fontSize: 16, fontWeight: '700', color: colors.text },
  orderTotal: { fontSize: 16, fontWeight: '800', color: colors.primary },
  orderDate: { fontSize: 13, color: colors.muted, marginBottom: 6 },
  customerName: { fontSize: 14, color: colors.text, marginBottom: 4 },
  orderItems: { fontSize: 14, color: colors.muted },
  outlineButton: { borderColor: colors.border, borderWidth: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  buttonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
