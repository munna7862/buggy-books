import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { MOBILE_TEST_IDS, cartItemRemoveTestId, cartItemRowTestId } from '@buggybooks/contracts';
import { type CartItemSummary, useCart } from '../cart/CartContext';
import { useChaos } from '../chaos/ChaosContext';
import { colors } from '../theme';

const ids = MOBILE_TEST_IDS.cart;

export function CartScreen({ onProceedToCheckout }: { onProceedToCheckout: () => void }) {
  const { cartSummary, itemCount, total, loading, error, removeFromCart, clearCart, refreshCart } = useCart();
  const { tid } = useChaos();

  function renderItem({ item }: { item: CartItemSummary }) {
    const subtotal = item.book.price * item.quantity;
    return (
      <View testID={cartItemRowTestId(item.book.id)} style={styles.itemRow}>
        <View style={styles.itemDetails}>
          <Text style={styles.itemTitle}>{item.book.title}</Text>
          <Text style={styles.itemAuthor}>{item.book.author}</Text>
          <Text style={styles.itemMeta}>
            ${item.book.price.toFixed(2)} × {item.quantity} = ${subtotal.toFixed(2)}
          </Text>
        </View>
        <Pressable
          testID={cartItemRemoveTestId(item.book.id)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item.book.title} from cart`}
          onPress={() => void removeFromCart(item.book.id)}
          style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
        >
          <Text style={styles.removeText}>Remove</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container} testID={ids.screen}>
      <Text style={styles.header} accessibilityRole="header">
        Your Cart ({itemCount})
      </Text>

      {error ? (
        <View style={styles.errorContainer}>
          <Text testID={ids.error} style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
          <Pressable
            testID={ids.retry}
            accessibilityRole="button"
            accessibilityLabel="Retry cart load"
            onPress={() => void refreshCart()}
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      {loading && itemCount === 0 ? (
        <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
      ) : itemCount === 0 ? (
        <View style={styles.emptyContainer}>
          <Text testID={ids.empty} style={styles.emptyText}>
            Your cart is empty
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            testID={ids.list}
            data={cartSummary}
            keyExtractor={(item) => item.book.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
          />

          <View style={styles.footer}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total:</Text>
              <Text testID={ids.total} style={styles.totalValue}>
                ${total.toFixed(2)}
              </Text>
            </View>

            <View style={styles.actionRow}>
              <Pressable
                testID={tid(ids.clear)}
                accessibilityRole="button"
                accessibilityLabel="Clear cart"
                onPress={() => void clearCart()}
                style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
              >
                <Text style={styles.clearButtonText}>Clear</Text>
              </Pressable>

              <Pressable
                testID={tid(ids.checkout)}
                accessibilityRole="button"
                accessibilityLabel="Proceed to checkout"
                onPress={onProceedToCheckout}
                style={({ pressed }) => [styles.checkoutButton, pressed && styles.pressed]}
              >
                <Text style={styles.checkoutButtonText}>Proceed to Checkout</Text>
              </Pressable>
            </View>
          </View>
        </>
      )}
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
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemDetails: { flex: 1, marginRight: 12 },
  itemTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  itemAuthor: { fontSize: 14, color: colors.muted, marginTop: 2 },
  itemMeta: { fontSize: 14, color: colors.primary, fontWeight: '600', marginTop: 4 },
  removeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.danger,
    minHeight: 40,
    justifyContent: 'center',
  },
  removeText: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 16,
    backgroundColor: colors.background,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  totalLabel: { fontSize: 18, color: colors.muted, fontWeight: '600' },
  totalValue: { fontSize: 24, color: colors.text, fontWeight: '800' },
  actionRow: { flexDirection: 'row', gap: 12 },
  clearButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  clearButtonText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  checkoutButton: {
    flex: 2,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  checkoutButtonText: { color: colors.background, fontSize: 16, fontWeight: '700' },
  outlineButton: { borderColor: colors.border, borderWidth: 1, borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  buttonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
